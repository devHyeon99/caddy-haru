import type { GolfClub, Round, RoundSlot } from '@caddy-haru/shared';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../shared/api/errors';
import {
  MESSAGES,
  firstFreeSlot,
  initialRoundValues,
  isDirty,
  liveIncome,
  resetNineExtFee,
  toCreateRequest,
  toSaveErrorView,
  validateRoundForm,
  withCaddyFee,
  withGolfClub,
  withNineExtCount,
  withNineExtFee,
  type RoundFormValues,
} from './round-form';

// SCR-02 폼 규칙 — ui-design §4.5, api-spec §8 (T-W07 자동 채움, AC ID는 각 테스트 이름)

const T = '2026-11-29T00:00:00.000Z';
const club = (id: number, fee: number, isDefault = false): GolfClub => ({
  id,
  name: `골프장${id}`,
  defaultCaddyFee: fee,
  isDefault,
  createdAt: T,
  updatedAt: T,
});
const round = (slot: RoundSlot): Round => ({
  id: slot,
  playedOn: '2026-12-03',
  slot,
  golfClub: { id: 12, name: '가나 CC', hidden: false },
  caddyFee: 160000,
  nineExtCount: 0,
  nineExtFee: 0,
  overFee: 0,
  income: 160000,
  roundHalfUnits: 2,
  createdAt: T,
  updatedAt: T,
});

const clubs = [club(12, 160000, true), club(15, 150000)];
const base = (): RoundFormValues => initialRoundValues('2026-12-03', clubs, []);
const httpError = (status: number, code: string, message = code, fields?: unknown) =>
  new ApiRequestError('http', status, {
    code: code as never,
    message,
    requestId: 'req-1',
    ...(fields ? { fields: fields as never } : {}),
  });

describe('부 자동 선택 (FR-005)', () => {
  it('AC-005-1 그날 기록 없음 → 1부', () => {
    expect(firstFreeSlot([])).toBe(1);
  });
  it('AC-005-2 1부만 있음 → 2부, 빈 부가 있으면 가장 빠른 부', () => {
    expect(firstFreeSlot([round(1)])).toBe(2);
    expect(firstFreeSlot([round(2)])).toBe(1);
    expect(firstFreeSlot([round(1), round(2)])).toBe(3);
  });
  it('AC-005-4 1·2·3부 모두 → null, 검사 문구 "모두 기록돼 있어요"', () => {
    expect(firstFreeSlot([round(1), round(2), round(3)])).toBeNull();
    const values = initialRoundValues('2026-12-03', clubs, [round(1), round(2), round(3)]);
    expect(validateRoundForm(values, true).slot).toBe(MESSAGES.slotsFull);
  });
});

describe('처음 값·골프장·캐디피 (FR-006)', () => {
  it('AC-004-3·AC-006-1 기본 골프장과 그 기본 캐디피, 오버피 0, 나인추가 없음', () => {
    expect(base()).toEqual({
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: 12,
      caddyFee: '160000',
      overFee: '0',
      nineExtCount: 0,
      nineExtFee: '',
      nineExtFeeManual: false,
    });
  });
  it('기본 골프장이 없으면 C1 첫 항목', () => {
    expect(initialRoundValues('2026-12-03', [club(15, 150000)], []).golfClubId).toBe(15);
  });
  it('AC-006-2 골프장을 바꾸면 캐디피가 그 골프장 기본 캐디피로', () => {
    expect(withGolfClub(base(), clubs[1]!)).toMatchObject({ golfClubId: 15, caddyFee: '150000' });
  });
});

describe('나인추가 금액 (FR-008)', () => {
  it('AC-008-1·3 1회 → 80,000, 2회 → 160,000', () => {
    expect(withNineExtCount(base(), 1).nineExtFee).toBe('80000');
    expect(withNineExtCount(base(), 2).nineExtFee).toBe('160000');
  });
  it('AC-008-9 캐디피 155,555 → 77,777 (원 단위 내림)', () => {
    expect(withNineExtCount(withCaddyFee(base(), '155555'), 1).nineExtFee).toBe('77777');
  });
  it('AC-008-5 자동 상태에서 캐디피·골프장을 바꾸면 다시 계산', () => {
    const one = withNineExtCount(base(), 1);
    expect(withCaddyFee(one, '150000').nineExtFee).toBe('75000');
    expect(withGolfClub(one, clubs[1]!).nineExtFee).toBe('75000');
  });
  it('AC-008-4·5 직접 고친 뒤에는 캐디피·횟수를 바꿔도 그대로, 되돌리기 → 자동', () => {
    const manual = withNineExtFee(withNineExtCount(base(), 1), '70000');
    expect(manual.nineExtFeeManual).toBe(true);
    expect(withCaddyFee(manual, '150000').nineExtFee).toBe('70000');
    expect(withNineExtCount(manual, 2).nineExtFee).toBe('70000');
    expect(resetNineExtFee(withCaddyFee(manual, '150000'))).toMatchObject({
      nineExtFee: '75000',
      nineExtFeeManual: false,
    });
  });
  it('[없음]이면 금액·직접 입력 상태를 비운다', () => {
    const manual = withNineExtFee(withNineExtCount(base(), 1), '70000');
    expect(withNineExtCount(manual, 0)).toMatchObject({
      nineExtCount: 0,
      nineExtFee: '',
      nineExtFeeManual: false,
    });
  });
  it('AC-008-2 이 라운드 수입 = 캐디피 + 나인추가 + 오버피', () => {
    expect(liveIncome({ ...withNineExtCount(base(), 1), overFee: '20000' })).toBe(260000);
    expect(liveIncome({ ...base(), overFee: '' })).toBe(160000);
  });
});

describe('검사 (화면에서 먼저)', () => {
  it('AC-001-2 비어 있는 칸을 모두 알려 준다', () => {
    const empty: RoundFormValues = {
      ...base(),
      playedOn: '',
      slot: null,
      golfClubId: null,
      caddyFee: '',
    };
    expect(Object.keys(validateRoundForm(empty, false))).toEqual([
      'playedOn',
      'slot',
      'golfClubId',
      'caddyFee',
    ]);
  });
  it.each(['0', '1000001'])('AC-001-3 캐디피 %s → 범위 안내', (fee) => {
    expect(validateRoundForm({ ...base(), caddyFee: fee }, false).caddyFee).toBe(
      MESSAGES.caddyFeeRange,
    );
  });
  it('AC-002-1·3 오버피를 비우면 통과(0원), 1,000,001 → 범위 안내', () => {
    expect(validateRoundForm({ ...base(), overFee: '' }, false)).toEqual({});
    expect(validateRoundForm({ ...base(), overFee: '1000001' }, false).overFee).toBe(
      MESSAGES.overFeeRange,
    );
  });
  it('AC-008-7 2부인데 나인추가 있음 → 부 칸 오류 (횟수를 몰래 지우지 않음)', () => {
    const values = { ...withNineExtCount(base(), 1), slot: 2 as const };
    expect(validateRoundForm(values, false).slot).toBe(MESSAGES.nineExtSlot1Only);
    expect(values.nineExtCount).toBe(1);
  });
  it('나인추가 금액을 지우면 "입력해 주세요", 0 → 범위 안내', () => {
    const one = withNineExtCount(base(), 1);
    expect(validateRoundForm(withNineExtFee(one, ''), false).nineExtFee).toBe(
      MESSAGES.nineExtFeeRequired,
    );
    expect(validateRoundForm(withNineExtFee(one, '0'), false).nineExtFee).toBe(
      MESSAGES.nineExtFeeRange,
    );
  });
  it('날짜가 범위 밖이면 안내 (Q-027)', () => {
    expect(validateRoundForm({ ...base(), playedOn: '1999-12-31' }, false).playedOn).toBe(
      MESSAGES.playedOnInvalid,
    );
  });
});

describe('D3 본문', () => {
  it('AC-008-8 나인추가 없음 → nineExtCount 0만, 오버피 빈 칸 → 0', () => {
    expect(toCreateRequest({ ...base(), overFee: '' })).toEqual({
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: 12,
      caddyFee: 160000,
      overFee: 0,
      nineExtCount: 0,
    });
  });
  it('AC-008-4 횟수 ≥ 1이면 nineExtFee를 항상 보낸다', () => {
    const manual = withNineExtFee(withNineExtCount(base(), 1), '70000');
    expect(toCreateRequest(manual)).toMatchObject({ nineExtCount: 1, nineExtFee: 70000 });
  });
  it('isDirty: 처음 값과 같으면 false', () => {
    expect(isDirty(base(), base())).toBe(false);
    expect(isDirty(base(), { ...base(), overFee: '20000' })).toBe(true);
  });
});

describe('서버 오류 → 화면 (ui-design §1.3)', () => {
  it('AC-005-3 409 → 부 칸 + 그날 기록 다시 불러오기', () => {
    const view = toSaveErrorView(httpError(409, 'DUPLICATE_ROUND', '이미 1부 기록이 있습니다.'));
    expect(view.fields).toEqual({ slot: '이미 1부 기록이 있습니다.' });
    expect(view.refetchRoundsOfDay).toBe(true);
  });
  it.each(['GOLF_CLUB_NOT_FOUND', 'GOLF_CLUB_HIDDEN'])(
    '%s → 골프장 칸 + C1 다시 불러오기 (AC-N003-1, AC-004-4)',
    (code) => {
      const view = toSaveErrorView(httpError(code === 'GOLF_CLUB_HIDDEN' ? 422 : 404, code));
      expect(view.fields.golfClubId).toBe(code);
      expect(view.refetchGolfClubs).toBe(true);
    },
  );
  it('AC-008-7 422 NINE_EXT_SLOT1_ONLY → 부 칸', () => {
    expect(toSaveErrorView(httpError(422, 'NINE_EXT_SLOT1_ONLY', 'x')).fields).toEqual({
      slot: 'x',
    });
  });
  it('AC-001-2 400 fields → 칸마다, 맞는 칸이 없으면 배너', () => {
    const view = toSaveErrorView(
      httpError(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.', [
        { field: 'caddyFee', code: 'OUT_OF_RANGE', message: '캐디피 범위' },
        { field: 'userId', code: 'UNKNOWN_FIELD', message: '모르는 필드' },
      ]),
    );
    expect(view.fields).toEqual({ caddyFee: '캐디피 범위' });
    expect(view.banner).toEqual({ message: '모르는 필드', requestId: 'req-1' });
  });
  it('500·네트워크 → 배너 + 오류 번호, 취소 → 아무것도 없음', () => {
    expect(toSaveErrorView(httpError(500, 'INTERNAL_ERROR')).banner).toEqual({
      message: '저장하지 못했어요. 다시 저장해 주세요.',
      requestId: 'req-1',
    });
    expect(toSaveErrorView(new ApiRequestError('unavailable', null)).banner?.message).toBe(
      '저장하지 못했어요. 다시 저장해 주세요.',
    );
    expect(toSaveErrorView(new ApiRequestError('cancelled', null))).toMatchObject({
      fields: {},
      banner: null,
    });
  });
});
