// 도메인 상수 — srs.md 공통 입력 규칙, api-spec.md §5(D3·D4), data-model.md §4

/** 부(1부·2부·3부) — FR-005 */
export const ROUND_SLOTS = [1, 2, 3] as const;
export type RoundSlot = (typeof ROUND_SLOTS)[number];

/** 캐디피·기본 캐디피·나인추가 금액 범위(원, 정수) — AC-001-3, AC-006-3, AC-008-4 */
export const FEE_MIN = 1;
export const FEE_MAX = 1_000_000;

/** 오버피 범위(원, 정수) — AC-002-1·3 */
export const OVER_FEE_MIN = 0;
export const OVER_FEE_MAX = 1_000_000;

/** 나인추가 — 1부만(AC-008-6·7), 최대 2회(AC-008-10) */
export const NINE_EXT_SLOT: RoundSlot = 1;
export const NINE_EXT_MAX_COUNT = 2;

/** 골프장 이름 길이(앞뒤 공백 제거 후) — data-model.md §4, api-spec.md C2, AC-004-1 */
export const GOLF_CLUB_NAME_MIN_LENGTH = 1;
export const GOLF_CLUB_NAME_MAX_LENGTH = 50;

export function isRoundSlot(value: unknown): value is RoundSlot {
  return value === 1 || value === 2 || value === 3;
}

/** 날짜 허용 범위(기술적 안전 범위) — api-spec §1.1, Q-027. 과거·오늘·미래 모두 허용 (AC-001-4) */
export const DATE_MIN = '2000-01-01';
export const DATE_MAX = '2099-12-31';

/** `YYYY-MM-DD` 형식이고 실재하는 날짜인가 (범위는 따로 `isDateInRange`) — api-spec §1.1 */
export function isCalendarDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

/** `YYYY-MM` 형식이고 1~12월인가 — D1 `month` 쿼리 */
export function isCalendarMonth(value: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  return !!m && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

/** `YYYY-MM-DD`(또는 `YYYY-MM`) 문자열이 2000~2099 범위 안인가. 형식이 맞는 값에만 쓴다 */
export function isDateInRange(value: string): boolean {
  const year = Number(value.slice(0, 4));
  return year >= Number(DATE_MIN.slice(0, 4)) && year <= Number(DATE_MAX.slice(0, 4));
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** `YYYY-MM` + n달 → `YYYY-MM` (달력 이전/다음 달 AC-010-2, 월 범위 쿼리) */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
