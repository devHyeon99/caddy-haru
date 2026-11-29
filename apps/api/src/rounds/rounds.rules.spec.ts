import { describe, expect, it } from 'vitest';
import { AppError } from '../common/errors.js';
import {
  type RoundValues,
  assertMergedFormat,
  assertNineExtRules,
  mergeRound,
} from './rounds.rules.js';

// 라운드 값 합치기·업무 규칙 (api-spec §8, FR-008) — DB 없이 확인하는 단위 테스트

const base = { playedOn: '2026-12-03', slot: 1 as const, golfClubId: 12, caddyFee: 160000 };
const existing: RoundValues = { ...base, overFee: 20000, nineExtCount: 1, nineExtFee: 70000 };

const codeOf = (run: () => void): string | undefined => {
  try {
    run();
    return undefined;
  } catch (err) {
    return (err as AppError).code;
  }
};

describe('mergeRound — D3 (기존 값 없음)', () => {
  it('AC-002-1·AC-008-8 오버피·나인추가 생략 → 0', () => {
    expect(mergeRound(undefined, base)).toEqual({
      ...base,
      overFee: 0,
      nineExtCount: 0,
      nineExtFee: 0,
    });
  });

  it('AC-008-1·3·9 금액 생략 → ⌊캐디피 ÷ 2⌋ × 횟수', () => {
    expect(mergeRound(undefined, { ...base, nineExtCount: 1 }).nineExtFee).toBe(80000);
    expect(mergeRound(undefined, { ...base, nineExtCount: 2 }).nineExtFee).toBe(160000);
    expect(mergeRound(undefined, { ...base, caddyFee: 155555, nineExtCount: 1 }).nineExtFee).toBe(
      77777,
    );
  });

  it('AC-008-4 금액을 보내면 그 값', () => {
    expect(mergeRound(undefined, { ...base, nineExtCount: 1, nineExtFee: 70000 }).nineExtFee).toBe(
      70000,
    );
  });
});

describe('mergeRound — D4 (기존 값과 합침)', () => {
  it('금액·캐디피·횟수를 안 바꾸면 기존 나인추가 금액 유지 (AC-008-4)', () => {
    expect(mergeRound(existing, { overFee: 0 })).toEqual({ ...existing, overFee: 0 });
  });

  it('AC-008-5 캐디피나 횟수를 바꾸고 금액을 생략하면 결과 값으로 다시 계산', () => {
    expect(mergeRound(existing, { caddyFee: 150000 }).nineExtFee).toBe(75000);
    expect(mergeRound(existing, { nineExtCount: 2 }).nineExtFee).toBe(160000);
  });

  it('횟수를 0으로 바꾸면 금액도 0', () => {
    expect(mergeRound(existing, { nineExtCount: 0 })).toMatchObject({
      nineExtCount: 0,
      nineExtFee: 0,
    });
  });
});

describe('assertMergedFormat (400)', () => {
  it('횟수 ≥ 1인데 금액 0 → 400 (직접 0을 보냄, 캐디피 1원의 기본 금액 0)', () => {
    expect(codeOf(() => assertMergedFormat(mergeRound(existing, { nineExtFee: 0 })))).toBe(
      'VALIDATION_FAILED',
    );
    expect(
      codeOf(() =>
        assertMergedFormat(mergeRound(undefined, { ...base, caddyFee: 1, nineExtCount: 1 })),
      ),
    ).toBe('VALIDATION_FAILED');
  });

  it('경계: 캐디피 1,000,000원 × 2회 = 1,000,000원은 통과', () => {
    expect(
      codeOf(() =>
        assertMergedFormat(
          mergeRound(undefined, { ...base, caddyFee: 1_000_000, nineExtCount: 2 }),
        ),
      ),
    ).toBeUndefined();
  });
});

describe('assertNineExtRules (422)', () => {
  it('AC-008-6·7 1부가 아닌데 횟수 ≥ 1 → NINE_EXT_SLOT1_ONLY', () => {
    const input = { ...base, slot: 2 as const, nineExtCount: 1 };
    expect(codeOf(() => assertNineExtRules(mergeRound(undefined, input), input))).toBe(
      'NINE_EXT_SLOT1_ONLY',
    );
    const move = { slot: 3 as const };
    expect(codeOf(() => assertNineExtRules(mergeRound(existing, move), move))).toBe(
      'NINE_EXT_SLOT1_ONLY',
    );
  });

  it('AC-008-8 결과 횟수 0인데 0이 아닌 금액 → NINE_EXT_FEE_WITHOUT_COUNT, 금액 0은 허용', () => {
    const withFee = { ...base, nineExtFee: 5000 };
    expect(codeOf(() => assertNineExtRules(mergeRound(undefined, withFee), withFee))).toBe(
      'NINE_EXT_FEE_WITHOUT_COUNT',
    );
    const zero = { ...base, nineExtFee: 0 };
    expect(codeOf(() => assertNineExtRules(mergeRound(undefined, zero), zero))).toBeUndefined();
    const clear = { nineExtCount: 0, nineExtFee: 70000 };
    expect(codeOf(() => assertNineExtRules(mergeRound(existing, clear), clear))).toBe(
      'NINE_EXT_FEE_WITHOUT_COUNT',
    );
  });

  it('나인추가를 지우면서 2부로 옮기는 건 허용', () => {
    const input = { slot: 2 as const, nineExtCount: 0 };
    expect(codeOf(() => assertNineExtRules(mergeRound(existing, input), input))).toBeUndefined();
  });
});
