import { DATE_MAX, DATE_MIN, isCalendarDate, isDateInRange } from '@caddy-haru/shared';

// 날짜 표시·"오늘" — ui-design §1.2 (기준 시간대 Asia/Seoul)

const seoulDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 한국 시간 기준 오늘 `YYYY-MM-DD` */
export function todayInSeoul(now: Date = new Date()): string {
  return seoulDate.format(now);
}

/** `2026-12-03` → `12월 3일 (수)` */
export function formatDateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!;
  return `${m}월 ${d}일 (${weekday})`;
}

/** 주소의 `date` 쿼리 → 쓸 수 있는 날짜면 그대로, 아니면 null (api-spec §1.1, Q-027) */
export function parseDateParam(raw: string | null): string | null {
  return raw && isCalendarDate(raw) && isDateInRange(raw) ? raw : null;
}

/** `<input type="date">`의 min·max (Q-027) */
export const DATE_INPUT_MIN = DATE_MIN;
export const DATE_INPUT_MAX = DATE_MAX;
