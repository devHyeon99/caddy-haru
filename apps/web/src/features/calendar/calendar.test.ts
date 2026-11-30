import type { Round, RoundSlot } from '@caddy-haru/shared';
import { describe, expect, it } from 'vitest';
import {
  adjacentMonth,
  buildMonthGrid,
  calendarPath,
  formatManwon,
  formatMonthTitle,
  isDayFull,
  parseMonthParam,
} from './calendar';

// 달력 계산 — ui-design §4.8·§1.2 (FR-010), T-U06

describe('parseMonthParam (T-U06, ADR-0009)', () => {
  it('쓸 수 있는 달은 그대로', () => {
    expect(parseMonthParam('2026-11', '2026-12')).toBe('2026-11');
    expect(parseMonthParam('2000-01', '2026-12')).toBe('2000-01');
    expect(parseMonthParam('2099-12', '2026-12')).toBe('2099-12');
  });

  it('없거나 잘못된 값·범위 밖은 이번 달로', () => {
    for (const raw of [null, '', '2026-13', '2026-1', '2026-12-01', 'abc', '1999-12', '2100-01']) {
      expect(parseMonthParam(raw, '2026-12'), String(raw)).toBe('2026-12');
    }
  });
});

describe('adjacentMonth (AC-010-2)', () => {
  it('연도를 넘어 이전·다음 달', () => {
    expect(adjacentMonth('2026-12', 1)).toBe('2027-01');
    expect(adjacentMonth('2026-01', -1)).toBe('2025-12');
  });

  it('2000-01 이전·2099-12 다음은 없음(버튼 비활성)', () => {
    expect(adjacentMonth('2000-01', -1)).toBeNull();
    expect(adjacentMonth('2099-12', 1)).toBeNull();
  });
});

describe('buildMonthGrid', () => {
  it('2026년 12월: 화요일 시작, 5줄, 일요일 시작 주', () => {
    const weeks = buildMonthGrid('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
    expect(weeks[4]).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
    ]);
  });

  it('줄 수는 필요한 만큼 (2026-02 = 4줄, 2026-08 = 6줄), 윤년 2월 29일', () => {
    expect(buildMonthGrid('2026-02')).toHaveLength(4);
    expect(buildMonthGrid('2026-08')).toHaveLength(6);
    expect(buildMonthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29);
  });
});

describe('formatManwon (ui-design §1.2: 만 원 단위, 소수 첫째 자리까지 버림)', () => {
  it('AC-010-1 달력 칸 축약', () => {
    expect(formatManwon(260000)).toBe('26만');
    expect(formatManwon(255000)).toBe('25.5만');
    expect(formatManwon(160000)).toBe('16만');
    expect(formatManwon(705000)).toBe('70.5만');
    expect(formatManwon(259999)).toBe('25.9만'); // 버림
    expect(formatManwon(3000000)).toBe('300만');
  });
});

describe('formatMonthTitle·calendarPath', () => {
  it('제목·주소', () => {
    expect(formatMonthTitle('2026-12')).toBe('2026년 12월');
    expect(formatMonthTitle('2027-01')).toBe('2027년 1월');
    expect(calendarPath('2026-12')).toBe('/?month=2026-12');
    expect(calendarPath('2026-12', '2026-12-03')).toBe('/?month=2026-12&date=2026-12-03');
  });
});

describe('isDayFull (AC-005-4)', () => {
  const r = (slot: RoundSlot) => ({ slot }) as Round;
  it('1·2·3부가 모두 있을 때만', () => {
    expect(isDayFull([r(1), r(2), r(3)])).toBe(true);
    expect(isDayFull([r(1), r(3)])).toBe(false);
    expect(isDayFull([])).toBe(false);
  });
});
