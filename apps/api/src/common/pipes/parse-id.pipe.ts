import { type PipeTransform } from '@nestjs/common';
import { AppError } from '../errors.js';

const INT4_MAX = 2_147_483_647;

/**
 * 경로 `:id` → 양의 정수 (api-spec C3·C4 "`:id`가 양의 정수가 아님 → 400").
 * DB integer 범위를 넘는 값도 400 — 쿼리까지 가지 않는다.
 */
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^[1-9][0-9]{0,9}$/.test(value) ? Number(value) : NaN;
    if (!(id <= INT4_MAX)) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'id', code: 'INVALID_FORMAT', message: '주소의 ID가 올바르지 않습니다.' },
      ]);
    }
    return id;
  }
}
