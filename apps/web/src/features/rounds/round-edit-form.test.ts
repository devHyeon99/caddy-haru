import type { Round } from '@caddy-haru/shared';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../shared/api/errors';
import {
  formValuesFromRound,
  parseRoundId,
  toDeleteErrorView,
  toSaveErrorView,
  toUpdateRequest,
  usedSlots,
  withCaddyFee,
  withGolfClub,
  withNineExtCount,
  withNineExtFee,
} from './round-form';

// SCR-02e·DLG-01 폼 규칙 — ui-design §4.6·§4.7, api-spec §8 D4·D5 (FR-003, AC ID는 각 테스트 이름)

const T = '2026-11-29T00:00:00.000Z';
const saved = (over: Partial<Round> = {}): Round => ({
  id: 301,
  playedOn: '2026-12-03',
  slot: 1,
  golfClub: { id: 12, name: '가나 CC', hidden: false },
  caddyFee: 160000,
  nineExtCount: 1,
  nineExtFee: 80000,
  overFee: 20000,
  income: 260000,
  roundHalfUnits: 3,
  createdAt: T,
  updatedAt: T,
  ...over,
});
const club15 = {
  id: 15,
  name: '다라 GC',
  defaultCaddyFee: 150000,
  isDefault: false,
  createdAt: T,
  updatedAt: T,
};
const httpError = (status: number, code: string) =>
  new ApiRequestError('http', status, { code: code as never, message: code, requestId: 'req-1' });

describe('처음 값 = D2 그대로 (ui-design §4.6)', () => {
  it('FR-007·AC-007-1 저장된 캐디피·오버피·나인추가를 그대로 채운다', () => {
    expect(formValuesFromRound(saved())).toEqual({
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: 12,
      caddyFee: '160000',
      overFee: '20000',
      nineExtCount: 1,
      nineExtFee: '80000',
      nineExtFeeManual: false,
    });
  });

  it('AC-008-5 금액이 ⌊캐디피÷2⌋×횟수와 다르면 "직접 입력함" 상태로 연다', () => {
    expect(formValuesFromRound(saved({ nineExtFee: 70000 })).nineExtFeeManual).toBe(true);
    // 직접 입력 상태라 캐디피를 바꿔도 금액 유지 (AC-008-4)
    const v = withCaddyFee(formValuesFromRound(saved({ nineExtFee: 70000 })), '170000');
    expect(v.nineExtFee).toBe('70000');
  });

  it('나인추가 없음 → 금액 칸은 비어 있고 자동 상태', () => {
    const v = formValuesFromRound(saved({ nineExtCount: 0, nineExtFee: 0, slot: 2 }));
    expect(v).toMatchObject({ nineExtCount: 0, nineExtFee: '', nineExtFeeManual: false });
  });
});

describe('부 사용 표시 — 이 라운드의 부는 고를 수 있다', () => {
  it('exceptId로 지금 고치는 라운드를 뺀다', () => {
    const others = [saved({ id: 301, slot: 1 }), saved({ id: 302, slot: 2 })];
    expect([...usedSlots(others, 301)]).toEqual([2]);
    expect([...usedSlots(others)]).toEqual([1, 2]);
  });
});

describe('D4 본문 = 바뀐 필드만 (AC-003-1)', () => {
  it('바뀐 것이 없으면 null (빈 PATCH 안 보냄)', () => {
    expect(toUpdateRequest(saved(), formValuesFromRound(saved()))).toBeNull();
  });

  it('AC-003-1 캐디피만 바꿈(나인추가 자동) → 캐디피 + 다시 계산한 나인추가 금액', () => {
    const v = withCaddyFee(formValuesFromRound(saved()), '150000');
    expect(toUpdateRequest(saved(), v)).toEqual({ caddyFee: 150000, nineExtFee: 75000 });
  });

  it('AC-008-4 직접 입력한 나인추가 금액은 캐디피를 바꿔도 그 금액으로 보낸다', () => {
    const original = saved({ nineExtFee: 70000 });
    const v = withCaddyFee(formValuesFromRound(original), '150000');
    expect(toUpdateRequest(original, v)).toEqual({ caddyFee: 150000, nineExtFee: 70000 });
  });

  it('나인추가 금액만 고침 → 금액만', () => {
    const v = withNineExtFee(formValuesFromRound(saved()), '60000');
    expect(toUpdateRequest(saved(), v)).toEqual({ nineExtFee: 60000 });
  });

  it('AC-008-8 나인추가 [없음] → nineExtCount 0만 (금액 안 보냄)', () => {
    const v = withNineExtCount(formValuesFromRound(saved()), 0);
    expect(toUpdateRequest(saved(), v)).toEqual({ nineExtCount: 0 });
  });

  it('AC-003-2 날짜·부를 바꾸면 그 둘만 (나인추가 없는 라운드)', () => {
    const original = saved({ slot: 2, nineExtCount: 0, nineExtFee: 0 });
    const v = { ...formValuesFromRound(original), playedOn: '2026-12-04', slot: 3 as const };
    expect(toUpdateRequest(original, v)).toEqual({ playedOn: '2026-12-04', slot: 3 });
  });

  it('AC-004-4 골프장을 안 바꾸면 golfClubId를 보내지 않는다 (숨긴 골프장 라운드도 고칠 수 있게)', () => {
    const original = saved({ golfClub: { id: 9, name: '마바 CC', hidden: true } });
    const v = { ...formValuesFromRound(original), overFee: '0' };
    expect(toUpdateRequest(original, v)).toEqual({ overFee: 0 });
  });

  it('AC-006-2 골프장을 바꾸면 골프장·캐디피·나인추가 금액', () => {
    const v = withGolfClub(formValuesFromRound(saved()), club15);
    expect(toUpdateRequest(saved(), v)).toEqual({
      golfClubId: 15,
      caddyFee: 150000,
      nineExtFee: 75000,
    });
  });

  it('오버피를 비우면 0으로 (AC-002-1)', () => {
    const v = { ...formValuesFromRound(saved()), overFee: '' };
    expect(toUpdateRequest(saved(), v)).toEqual({ overFee: 0 });
  });
});

describe('주소 :id', () => {
  it('양의 정수만 (api-spec ParseIdPipe와 같은 규칙)', () => {
    expect(parseRoundId('301')).toBe(301);
    expect(parseRoundId('0')).toBeNull();
    expect(parseRoundId('01')).toBeNull();
    expect(parseRoundId('abc')).toBeNull();
    expect(parseRoundId('2147483648')).toBeNull();
    expect(parseRoundId(undefined)).toBeNull();
  });
});

describe('서버 오류 → 화면 (ui-design §1.3)', () => {
  it('AC-N003-1 D4 404 ROUND_NOT_FOUND → "찾을 수 없어요"', () => {
    expect(toSaveErrorView(httpError(404, 'ROUND_NOT_FOUND')).roundNotFound).toBe(true);
  });

  it('DLG-01: 404 → notFound, 500 → 창 안 배너 + 오류 번호, 취소 → 아무것도 없음', () => {
    expect(toDeleteErrorView(httpError(404, 'ROUND_NOT_FOUND'))).toEqual({ notFound: true });
    expect(toDeleteErrorView(httpError(500, 'INTERNAL'))).toEqual({
      notFound: false,
      banner: { message: '삭제하지 못했어요. 다시 시도해 주세요.', requestId: 'req-1' },
    });
    expect(toDeleteErrorView(new ApiRequestError('cancelled', null))).toEqual({
      notFound: false,
      banner: null,
    });
    expect(toDeleteErrorView(new Error('x'))).toMatchObject({ notFound: false });
  });
});
