import type { ApiFieldError, FieldErrorCode } from '@caddy-haru/shared';
import { type ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { AppError } from '../errors.js';

/** 한 필드에 여러 규칙이 실패하면 사용자가 먼저 고칠 것 하나만 알려 준다 */
const PRIORITY: FieldErrorCode[] = [
  'UNKNOWN_FIELD',
  'REQUIRED',
  'INVALID_TYPE',
  'INVALID_FORMAT',
  'TOO_LONG',
  'OUT_OF_RANGE',
];

/**
 * 전역 ValidationPipe (architecture §3.2, ADR-0005 ①).
 * - `whitelist` + `forbidNonWhitelisted`: DTO에 없는 필드(`userId` 등)는 400 UNKNOWN_FIELD (T-E05, NFR-003)
 * - `enableImplicitConversion: false`: 문자열 "150000"을 숫자로 바꾸지 않는다
 * - 실패는 모든 필드를 `fields`에 모아 400 VALIDATION_FAILED 하나로 (AC-001-2)
 */
export function createValidationPipe(): ValidationPipe {
  return new BodyValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    validationError: { target: false, value: false },
    exceptionFactory: (errors) => {
      const fields = toFieldErrors(errors);
      return new AppError('VALIDATION_FAILED', undefined, fields.length ? fields : undefined);
    },
  });
}

export function toFieldErrors(errors: ValidationError[], parent = ''): ApiFieldError[] {
  const result: ApiFieldError[] = [];
  for (const error of errors) {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const constraints = error.constraints ?? {};
    const failed = Object.keys(constraints).map((name) => ({
      code: constraintCode(name, error.contexts?.[name]),
      message: constraints[name]!,
    }));
    failed.sort((a, b) => PRIORITY.indexOf(a.code) - PRIORITY.indexOf(b.code));
    // 본문이 객체가 아님(배열 등) → 필드 정보 없이 VALIDATION_FAILED
    if (failed[0] && !('unknownValue' in constraints)) result.push({ field, ...failed[0] });
    if (error.children?.length) result.push(...toFieldErrors(error.children, field));
  }
  return result;
}

function constraintCode(constraint: string, context: unknown): FieldErrorCode {
  if (constraint === 'whitelistValidation') return 'UNKNOWN_FIELD';
  const code = (context as { code?: FieldErrorCode } | undefined)?.code;
  return code ?? 'INVALID_FORMAT';
}

/** 본문 DTO는 JSON 객체여야 한다. 배열·문자열 등은 필드 정보 없이 400 (class-transformer가 배열을 객체처럼 다루는 것 방지) */
class BodyValidationPipe extends ValidationPipe {
  override async transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    const isDto = metadata.type === 'body' && typeof metadata.metatype === 'function';
    if (
      isDto &&
      value !== undefined &&
      (typeof value !== 'object' || value === null || Array.isArray(value))
    ) {
      throw new AppError('VALIDATION_FAILED');
    }
    return super.transform(value, metadata);
  }

  /**
   * 경로·쿼리의 문자열을 숫자·불리언으로 몰래 바꾸지 않는다 (`"01"` → 1이 되면 ParseIdPipe가 못 막는다).
   * 경로 `:id`는 ParseIdPipe, 쿼리는 각 DTO 규칙이 직접 해석한다.
   */
  protected override transformPrimitive(value: unknown): unknown {
    return value;
  }
}
