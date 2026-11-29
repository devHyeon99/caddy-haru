import type { FieldErrorCode } from '@caddy-haru/shared';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsInt,
  IsString,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
  type ValidationOptions,
} from 'class-validator';

/**
 * DTO 필드 규칙 — 실패하면 api-spec §2.2의 필드 오류 코드(`context.code`)와 한국어 메시지를 남긴다.
 * 코드 변환은 `createValidationPipe`의 exceptionFactory가 한다 (ADR-0008).
 * 숫자·불리언은 자동 변환하지 않는다: `"150000"`(문자열)은 INVALID_TYPE (T-E13).
 */
const rule = (code: FieldErrorCode, message: string): ValidationOptions => ({
  message,
  context: { code },
});

/** 필수 필드 — 없거나 null이면 REQUIRED */
export const Required = (label: string) =>
  IsDefined(rule('REQUIRED', `${label}을(를) 입력해 주세요.`));

/**
 * 선택 필드 — 보내지 않았을 때(undefined)만 건너뛴다. `null`은 값으로 보고 검증해 거부한다
 * (`@IsOptional()`은 null도 건너뛰어 PATCH에서 "null로 지우기"가 조용히 무시된다).
 */
export const Optional = () => ValidateIf((_obj, value) => value !== undefined);

/** 정수 금액 범위 (NFR-005: 금액은 원 단위 정수) */
export function IntInRange(label: string, min: number, max: number): PropertyDecorator {
  const range = `${label}는 ${min.toLocaleString('ko-KR')}원 이상 ${max.toLocaleString('ko-KR')}원 이하로 입력해 주세요.`;
  return (target, key) => {
    IsInt(rule('INVALID_TYPE', `${label}는 숫자(정수)로 입력해 주세요.`))(target, key);
    Min(min, rule('OUT_OF_RANGE', range))(target, key);
    Max(max, rule('OUT_OF_RANGE', range))(target, key);
  };
}

export const Bool = (label: string) =>
  IsBoolean(rule('INVALID_TYPE', `${label}는 true 또는 false여야 합니다.`));

/**
 * 앞뒤 공백을 제거한 문자열, 글자 수 범위. 공백만 있으면 REQUIRED, 너무 길면 TOO_LONG.
 * 글자 수는 코드 포인트로 센다 — DB의 `length(btrim(name))`과 같은 기준 (data-model §4).
 */
export function TrimmedText(label: string, min: number, max: number): PropertyDecorator {
  return (target, key) => {
    Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))(target, key);
    IsString(rule('INVALID_TYPE', `${label}은(는) 글자로 입력해 주세요.`))(target, key);
    ValidateBy(
      {
        name: 'minChars',
        validator: { validate: (v) => typeof v !== 'string' || [...v].length >= min },
      },
      rule('REQUIRED', `${label}을(를) 입력해 주세요.`),
    )(target, key);
    ValidateBy(
      {
        name: 'maxChars',
        validator: { validate: (v) => typeof v !== 'string' || [...v].length <= max },
      },
      rule('TOO_LONG', `${label}은(는) ${max}자 이하로 입력해 주세요.`),
    )(target, key);
  };
}
