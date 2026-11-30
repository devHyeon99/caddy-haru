import {
  DATE_MAX,
  DATE_MIN,
  ROUND_SLOTS,
  type Round,
  isCalendarMonth,
  isDateInRange,
  shiftMonth,
} from '@caddy-haru/shared';

// 달력 SCR-03·날짜 시트 SCR-03d의 계산 — ui-design §4.8 (FR-010)

/** 달력으로 갈 수 있는 첫·마지막 달 (Q-027 날짜 범위 2000~2099) */
export const MONTH_MIN = DATE_MIN.slice(0, 7);
export const MONTH_MAX = DATE_MAX.slice(0, 7);

/** 주소의 `month` 쿼리 → 쓸 수 있는 달이면 그대로, 아니면 이번 달 (T-U06, ADR-0009) */
export function parseMonthParam(raw: string | null, thisMonth: string): string {
  return raw && isCalendarMonth(raw) && isDateInRange(raw) ? raw : thisMonth;
}

/** 이전/다음 달. 범위 밖이면 null (버튼 비활성) — AC-010-2 */
export function adjacentMonth(month: string, delta: -1 | 1): string | null {
  const next = shiftMonth(month, delta);
  return next < MONTH_MIN || next > MONTH_MAX ? null : next;
}

/** `2026-12` → `2026년 12월` */
export function formatMonthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${y}년 ${m}월`;
}

/**
 * 달력 칸 — 일요일 시작 주 단위. 그 달이 아닌 칸은 null.
 * 줄 수는 그 달에 필요한 만큼(4~6줄).
 */
export function buildMonthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * 달력 칸 금액 — 만 원 단위, 소수 첫째 자리까지 버림 (ui-design §1.2, AC-010-1).
 * `260000` → `26만`, `255000` → `25.5만`, `705000` → `70.5만`. 정확한 금액은 시트·월 합계에서.
 */
export function formatManwon(amount: number): string {
  const tenths = Math.floor(amount / 1000);
  const whole = Math.floor(tenths / 10);
  const rest = tenths % 10;
  return rest === 0 ? `${whole}만` : `${whole}.${rest}만`;
}

/** 1·2·3부가 모두 기록된 날 — [이 날 라운드 추가] 비활성 (AC-005-4) */
export function isDayFull(rounds: Round[]): boolean {
  return ROUND_SLOTS.every((slot) => rounds.some((r) => r.slot === slot));
}

/** SCR-03(홈)·SCR-03d 주소 — 시트 열림 = 주소의 `date` (ADR-0009, ui-design §4.4) */
export function calendarPath(month: string, date?: string): string {
  return date ? `/?month=${month}&date=${date}` : `/?month=${month}`;
}

/** 달력 = 홈 (ui-design §4.4) */
export const CALENDAR_PATH = '/';
