import { describe, expect, it } from 'vitest';
import { isCalendarDate, isCalendarMonth, isDateInRange, isRoundSlot } from './domain.js';

describe('isRoundSlot (FR-005)', () => {
  it('1·2·3부만 허용', () => {
    expect([1, 2, 3].every(isRoundSlot)).toBe(true);
    expect([0, 4, 1.5, '1', null].some(isRoundSlot)).toBe(false);
  });
});

describe('날짜 형식·범위 (api-spec §1.1, Q-027)', () => {
  it('실재하는 YYYY-MM-DD만 날짜로 본다 (윤년 포함)', () => {
    expect(['2026-12-03', '2024-02-29', '2000-01-01', '2099-12-31'].every(isCalendarDate)).toBe(
      true,
    );
    expect(
      [
        '2026-02-30',
        '2025-02-29',
        '2026-13-01',
        '2026-00-10',
        '2026-1-1',
        '2026-12-03T00:00',
        '',
      ].some(isCalendarDate),
    ).toBe(false);
  });

  it('YYYY-MM은 1~12월만', () => {
    expect(['2026-01', '2026-12'].every(isCalendarMonth)).toBe(true);
    expect(['2026-13', '2026-00', '2026-1', '2026-12-01'].some(isCalendarMonth)).toBe(false);
  });

  it('범위는 2000~2099년', () => {
    expect(isDateInRange('2000-01-01')).toBe(true);
    expect(isDateInRange('2099-12')).toBe(true);
    expect(isDateInRange('1999-12-31')).toBe(false);
    expect(isDateInRange('2100-01')).toBe(false);
  });
});
