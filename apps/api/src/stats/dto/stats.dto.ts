import { CalendarDate, Required } from '../../common/validation/field-rules.js';

/** E1 쿼리 — `month` 필수 (api-spec §9). 다른 쿼리(`userId` 등)는 ValidationPipe가 UNKNOWN_FIELD (NFR-003) */
export class MonthlyStatsQueryDto {
  @Required('월')
  @CalendarDate('월', 'month')
  month!: string;
}
