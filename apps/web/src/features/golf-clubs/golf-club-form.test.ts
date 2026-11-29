import type { GolfClub } from '@caddy-haru/shared';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../shared/api/errors';
import { displayAmountInput, normalizeAmountInput } from '../../shared/lib/money';
import { sortGolfClubs } from './api';
import {
  deleteResultMessage,
  parseGolfClubId,
  toCreateRequest,
  toSaveErrorView,
  toUpdateRequest,
  validateGolfClubForm,
} from './golf-club-form';

const club = (over: Partial<GolfClub> = {}): GolfClub => ({
  id: 12,
  name: '가나 CC',
  defaultCaddyFee: 150000,
  isDefault: true,
  createdAt: '2026-11-29T00:00:00.000Z',
  updatedAt: '2026-11-29T00:00:00.000Z',
  ...over,
});

const httpError = (status: number, error: object) =>
  new ApiRequestError('http', status, { requestId: 'req-1', message: '', ...error } as never);

// api-spec §7 "검증 규칙 (C2·C3 공통)"과 같은 규칙인지 — 서버 쪽은 T-E13·T-E17
describe('validateGolfClubForm (AC-004-1, FR-006)', () => {
  const ok = { name: '가나 CC', fee: '150000', isDefault: false };

  it('AC-004-1: 이름은 앞뒤 공백 제거 후 1~50자 — 공백만이면 입력 안내', () => {
    expect(validateGolfClubForm(ok)).toEqual({});
    expect(validateGolfClubForm({ ...ok, name: '   ' }).name).toBe('골프장 이름을 입력해 주세요.');
    expect(validateGolfClubForm({ ...ok, name: ` ${'가'.repeat(50)} ` })).toEqual({});
    expect(validateGolfClubForm({ ...ok, name: '가'.repeat(51) }).name).toBe(
      '골프장 이름은 50자 이하로 입력해 주세요.',
    );
  });

  it('AC-004-1: 글자 수는 코드 포인트로 센다(서버·DB와 같은 기준) — 이모지 50개는 통과', () => {
    expect(validateGolfClubForm({ ...ok, name: '⛳'.repeat(50) })).toEqual({});
    expect(validateGolfClubForm({ ...ok, name: '🏌'.repeat(50) })).toEqual({});
    expect(validateGolfClubForm({ ...ok, name: '🏌'.repeat(51) }).name).toBeDefined();
  });

  it('FR-006: 기본 캐디피는 1~1,000,000원 정수, 비어 있으면 입력 안내', () => {
    const range = '기본 캐디피는 1원 이상 1,000,000원 이하로 입력해 주세요.';
    expect(validateGolfClubForm({ ...ok, fee: '' }).defaultCaddyFee).toBe(
      '기본 캐디피를 입력해 주세요.',
    );
    expect(validateGolfClubForm({ ...ok, fee: '0' }).defaultCaddyFee).toBe(range);
    expect(validateGolfClubForm({ ...ok, fee: '1000001' }).defaultCaddyFee).toBe(range);
    expect(validateGolfClubForm({ ...ok, fee: '1' })).toEqual({});
    expect(validateGolfClubForm({ ...ok, fee: '1000000' })).toEqual({});
  });

  it('AC-001-2 방식: 두 칸이 모두 틀리면 두 칸 모두 오류', () => {
    expect(Object.keys(validateGolfClubForm({ name: '', fee: '', isDefault: false }))).toEqual([
      'name',
      'defaultCaddyFee',
    ]);
  });
});

describe('금액 입력 (ui-design §1.2)', () => {
  it('숫자 외 문자는 무시하고 앞자리 0을 지운다, 표시는 천 단위 쉼표', () => {
    expect(normalizeAmountInput('150,000원')).toBe('150000');
    expect(normalizeAmountInput('00150')).toBe('150');
    expect(normalizeAmountInput('0')).toBe('0');
    expect(normalizeAmountInput('-1.5')).toBe('15');
    expect(normalizeAmountInput('1234567890123')).toBe('123456789');
    expect(displayAmountInput('150000')).toBe('150,000');
    expect(displayAmountInput('')).toBe('');
  });
});

describe('C2·C3 본문', () => {
  it('AC-004-1: C2는 이름 앞뒤 공백을 지우고 금액을 정수로 보낸다', () => {
    expect(toCreateRequest({ name: '  가나 CC ', fee: '150000', isDefault: true })).toEqual({
      name: '가나 CC',
      defaultCaddyFee: 150000,
      isDefault: true,
    });
  });

  it('AC-007-1: 기본 캐디피만 바꾸면 C3에 defaultCaddyFee만', () => {
    expect(toUpdateRequest(club(), { name: '가나 CC ', fee: '160000', isDefault: true })).toEqual({
      defaultCaddyFee: 160000,
    });
  });

  it('AC-004-3: 기본 지정만 켜면 isDefault만, 아무것도 안 바꾸면 null(빈 PATCH 안 보냄)', () => {
    const other = club({ isDefault: false });
    expect(toUpdateRequest(other, { name: '가나 CC', fee: '150000', isDefault: true })).toEqual({
      isDefault: true,
    });
    expect(toUpdateRequest(other, { name: '가나 CC', fee: '150000', isDefault: false })).toBeNull();
  });
});

describe('toSaveErrorView (ui-design §1.3)', () => {
  it('400 fields → 맞는 칸에 서버 문구, 맞는 칸이 없으면 배너', () => {
    const view = toSaveErrorView(
      httpError(400, {
        code: 'VALIDATION_FAILED',
        fields: [
          { field: 'defaultCaddyFee', code: 'OUT_OF_RANGE', message: '범위 밖' },
          { field: 'hiddenAt', code: 'UNKNOWN_FIELD', message: '모르는 필드' },
        ],
      }),
    );
    expect(view.fields).toEqual({ defaultCaddyFee: '범위 밖' });
    expect(view.banner?.message).toBe('모르는 필드');
  });

  it('AC-004-2: 409 DUPLICATE_GOLF_CLUB_NAME → 이름 칸', () => {
    const view = toSaveErrorView(
      httpError(409, {
        code: 'DUPLICATE_GOLF_CLUB_NAME',
        message: '이미 같은 이름의 골프장이 있습니다.',
      }),
    );
    expect(view.fields).toEqual({ name: '이미 같은 이름의 골프장이 있습니다.' });
    expect(view.banner).toBeNull();
  });

  it('500·연결 실패 → "다시 저장" 배너 + 오류 번호, [취소]는 아무 안내 없음, 404는 notFound', () => {
    expect(toSaveErrorView(httpError(500, { code: 'INTERNAL_ERROR' })).banner).toEqual({
      message: '저장하지 못했어요. 다시 저장해 주세요.',
      requestId: 'req-1',
    });
    expect(toSaveErrorView(new ApiRequestError('unavailable', 503)).banner?.message).toBe(
      '저장하지 못했어요. 다시 저장해 주세요.',
    );
    expect(toSaveErrorView(new ApiRequestError('cancelled', null))).toEqual({
      fields: {},
      banner: null,
      notFound: false,
    });
    expect(toSaveErrorView(httpError(404, { code: 'GOLF_CLUB_NOT_FOUND' })).notFound).toBe(true);
  });
});

describe('deleteResultMessage (ui-design §4.7 DLG-02)', () => {
  it('AC-004-6: deleted → 삭제했어요', () => {
    expect(deleteResultMessage('deleted', true)).toBe('삭제했어요.');
  });
  it('AC-004-4: hidden → 숨겼고 지난 기록에는 그대로 보인다', () => {
    expect(deleteResultMessage('hidden', false)).toBe(
      '기록이 있어 목록에서 숨겼어요. 지난 기록에는 그대로 보여요.',
    );
  });
  it('AC-004-5: 기본 골프장을 숨기면 기본 지정 해제 안내가 붙는다', () => {
    expect(deleteResultMessage('hidden', true)).toContain('기본 골프장 지정도 해제됐어요.');
  });
});

describe('sortGolfClubs · parseGolfClubId', () => {
  it('C1 순서: 기본 먼저, 그다음 이름 코드 포인트 순(서버 COLLATE "C")', () => {
    const sorted = sortGolfClubs([
      club({ id: 1, name: '다라 GC', isDefault: false }),
      club({ id: 2, name: 'Zeta', isDefault: false }),
      club({ id: 3, name: '하늘 CC', isDefault: true }),
      club({ id: 4, name: '가나 CC', isDefault: false }),
    ]);
    expect(sorted.map((c) => c.id)).toEqual([3, 2, 4, 1]);
  });

  it('경로 :id는 서버와 같이 1~2147483647 십진수만', () => {
    expect(parseGolfClubId('12')).toBe(12);
    for (const bad of ['0', '01', '-1', '1.5', 'abc', '2147483648', '', undefined]) {
      expect(parseGolfClubId(bad)).toBeNull();
    }
  });
});
