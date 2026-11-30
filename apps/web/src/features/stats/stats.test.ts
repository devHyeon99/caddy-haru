import { describe, expect, it } from 'vitest';
import { roundCountDetail, statsPath } from './stats';

// SCR-04 표시 계산 — ui-design §4.9 (FR-011)
describe('통계 표시', () => {
  it('AC-011-5 라운드 수 설명: 건수 + 나인추가 횟수', () => {
    expect(roundCountDetail({ roundCount: 2, nineExtCountTotal: 1 })).toBe('2건 + 나인추가 1회');
  });
  it('AC-011-1 나인추가가 없으면 건수만', () => {
    expect(roundCountDetail({ roundCount: 3, nineExtCountTotal: 0 })).toBe('3건');
    expect(roundCountDetail({ roundCount: 0, nineExtCountTotal: 0 })).toBe('0건');
  });
  it('주소', () => {
    expect(statsPath('2026-12')).toBe('/stats?month=2026-12');
  });
});
