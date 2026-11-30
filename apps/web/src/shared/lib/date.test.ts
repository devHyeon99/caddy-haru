import { describe, expect, it } from 'vitest';
import { formatDateLabel, parseDateParam, todayInSeoul } from './date';

describe('날짜 표시 (ui-design §1.2)', () => {
  it('오늘은 한국 시간 기준 — UTC 15시는 한국 다음 날 0시', () => {
    expect(todayInSeoul(new Date('2026-12-02T14:59:59Z'))).toBe('2026-12-02');
    expect(todayInSeoul(new Date('2026-12-02T15:00:00Z'))).toBe('2026-12-03');
  });

  it('12월 3일 (수) 형식', () => {
    expect(formatDateLabel('2026-12-02')).toBe('12월 2일 (수)');
    expect(formatDateLabel('2026-12-03')).toBe('12월 3일 (목)');
    expect(formatDateLabel('2024-02-29')).toBe('2월 29일 (목)');
  });

  it('주소의 date는 실재하고 2000~2099년인 날짜만', () => {
    expect(parseDateParam('2026-12-03')).toBe('2026-12-03');
    expect(parseDateParam('2026-02-30')).toBeNull();
    expect(parseDateParam('1999-12-31')).toBeNull();
    expect(parseDateParam('abc')).toBeNull();
    expect(parseDateParam(null)).toBeNull();
  });
});
