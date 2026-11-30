import {
  FEE_MAX,
  FEE_MIN,
  NINE_EXT_SLOT,
  OVER_FEE_MAX,
  OVER_FEE_MIN,
  ROUND_SLOTS,
  defaultNineExtFee,
  isCalendarDate,
  isDateInRange,
  type CreateRoundRequest,
  type GolfClub,
  type Round,
  type RoundSlot,
  type UpdateRoundRequest,
} from '@caddy-haru/shared';
import { ApiRequestError } from '../../shared/api/errors';
import { formatAmount } from '../../shared/lib/money';

/**
 * SCR-02 라운드 추가·SCR-02e 수정 폼 — ui-design §4.5 "폼 동작 규칙"·§4.6, api-spec §8 "검증 규칙 (D3·D4)"
 * 서버와 같은 규칙으로 화면에서 먼저 검사한다. 서버 400·404·409·422가 오면 같은 칸에 서버 문구를 보인다(ui-design §1.3).
 * 금액은 숫자만 남긴 문자열로 들고 있다(`normalizeAmountInput`). 빈 문자열 = 입력 안 함.
 */

export type NineExtCount = 0 | 1 | 2;

export interface RoundFormValues {
  /** `YYYY-MM-DD`. 날짜 칸을 비우면 '' */
  playedOn: string;
  /** 그날 1~3부가 모두 차 있으면 null (AC-005-4) */
  slot: RoundSlot | null;
  golfClubId: number | null;
  caddyFee: string;
  /** 비우면 0원 (AC-002-1) */
  overFee: string;
  nineExtCount: NineExtCount;
  nineExtFee: string;
  /** 나인추가 금액을 직접 고쳤나 — 고쳤으면 캐디피·횟수가 바뀌어도 그대로 (AC-008-4·5) */
  nineExtFeeManual: boolean;
}

export type RoundField =
  'playedOn' | 'slot' | 'golfClubId' | 'caddyFee' | 'overFee' | 'nineExtCount' | 'nineExtFee';
export type FieldErrors = Partial<Record<RoundField, string>>;

export interface FormBanner {
  message: string;
  requestId?: string | null;
}

/** 오류가 여러 칸이면 이 순서로 첫 칸에 포커스 (ui-design §1.2) */
export const FIELD_ORDER: RoundField[] = [
  'playedOn',
  'slot',
  'golfClubId',
  'caddyFee',
  'overFee',
  'nineExtCount',
  'nineExtFee',
];

export const NINE_EXT_COUNTS: NineExtCount[] = [0, 1, 2];

// ── 부 (FR-005) ──

/**
 * 그날 이미 기록된 부. 수정 화면은 `exceptId`(지금 고치는 라운드)를 빼서
 * 이 라운드의 부는 고를 수 있고 다른 기록이 있는 부만 막는다 (ui-design §4.6)
 */
export function usedSlots(roundsOfDay: readonly Round[], exceptId?: number): Set<RoundSlot> {
  return new Set(roundsOfDay.filter((r) => r.id !== exceptId).map((r) => r.slot));
}

/** 그날 비어 있는 가장 빠른 부. 모두 차 있으면 null (AC-005-1·2·4, ui-design §3.2) */
export function firstFreeSlot(roundsOfDay: readonly Round[]): RoundSlot | null {
  const used = usedSlots(roundsOfDay);
  return ROUND_SLOTS.find((slot) => !used.has(slot)) ?? null;
}

// ── 처음 값 (AC-004-3, AC-005-1·2, AC-006-1) ──

/** 기본 골프장, 없으면 C1 첫 항목(기본이 먼저 정렬됨) */
export function pickInitialClub(clubs: readonly GolfClub[]): GolfClub | null {
  return clubs.find((c) => c.isDefault) ?? clubs[0] ?? null;
}

export function initialRoundValues(
  playedOn: string,
  clubs: readonly GolfClub[],
  roundsOfDay: readonly Round[],
): RoundFormValues {
  const club = pickInitialClub(clubs);
  return {
    playedOn,
    slot: firstFreeSlot(roundsOfDay),
    golfClubId: club?.id ?? null,
    caddyFee: club ? String(club.defaultCaddyFee) : '',
    overFee: '0',
    nineExtCount: 0,
    nineExtFee: '',
    nineExtFeeManual: false,
  };
}

/**
 * SCR-02e 처음 값 = D2 값 그대로 (ui-design §4.6). 캐디피를 골프장 기본값으로 바꾸지 않는다 (FR-007, AC-007-1).
 * 나인추가 금액이 ⌊캐디피÷2⌋×횟수와 다르면 "직접 입력함" 상태로 연다 (data-model §3.4, AC-008-5).
 */
export function formValuesFromRound(round: Round): RoundFormValues {
  const count = toNineExtCount(round.nineExtCount);
  return {
    playedOn: round.playedOn,
    slot: round.slot,
    golfClubId: round.golfClub.id,
    caddyFee: String(round.caddyFee),
    overFee: String(round.overFee),
    nineExtCount: count,
    nineExtFee: count === 0 ? '' : String(round.nineExtFee),
    nineExtFeeManual: count >= 1 && round.nineExtFee !== defaultNineExtFee(round.caddyFee, count),
  };
}

function toNineExtCount(n: number): NineExtCount {
  return n === 1 || n === 2 ? n : 0;
}

// ── 값 바꾸기 (ui-design §4.5 "폼 동작 규칙") ──

/** 자동 계산 금액 = ⌊캐디피 ÷ 2⌋ × 횟수 (shared `defaultNineExtFee`, AC-008-1·3·9). 캐디피가 비면 '' */
export function autoNineExtFee(caddyFee: string, count: NineExtCount): string {
  if (count === 0 || caddyFee === '') return '';
  return String(defaultNineExtFee(Number(caddyFee), count));
}

/** 자동 상태면 나인추가 금액을 다시 채운다 (AC-008-5) */
function refillNineExt(values: RoundFormValues): RoundFormValues {
  if (values.nineExtFeeManual) return values;
  return { ...values, nineExtFee: autoNineExtFee(values.caddyFee, values.nineExtCount) };
}

/** 골프장 바꿈 → 캐디피 = 그 골프장 기본 캐디피 (AC-006-2) */
export function withGolfClub(values: RoundFormValues, club: GolfClub): RoundFormValues {
  return refillNineExt({
    ...values,
    golfClubId: club.id,
    caddyFee: String(club.defaultCaddyFee),
  });
}

/** 캐디피 직접 수정 (AC-006-3) — 골프장 기본 캐디피는 바뀌지 않는다(D3에 금액만 보냄) */
export function withCaddyFee(values: RoundFormValues, caddyFee: string): RoundFormValues {
  return refillNineExt({ ...values, caddyFee });
}

export function withNineExtCount(values: RoundFormValues, count: NineExtCount): RoundFormValues {
  // [없음]으로 바꾸면 직접 입력 상태도 푼다 — 다시 횟수를 고르면 자동 금액부터 (AC-008-1)
  if (count === 0) return { ...values, nineExtCount: 0, nineExtFee: '', nineExtFeeManual: false };
  return refillNineExt({ ...values, nineExtCount: count });
}

/** 나인추가 금액 직접 수정 → "직접 입력함" (AC-008-4) */
export function withNineExtFee(values: RoundFormValues, fee: string): RoundFormValues {
  return { ...values, nineExtFee: fee, nineExtFeeManual: true };
}

/** [자동 계산으로 되돌리기] */
export function resetNineExtFee(values: RoundFormValues): RoundFormValues {
  return refillNineExt({ ...values, nineExtFeeManual: false });
}

/** 이 라운드 수입 = 캐디피 + 나인추가 + 오버피 (AC-008-2). 빈 칸은 0으로 본다 */
export function liveIncome(values: RoundFormValues): number {
  const n = (digits: string) => (digits === '' ? 0 : Number(digits));
  const nine = values.nineExtCount === 0 ? 0 : n(values.nineExtFee);
  return n(values.caddyFee) + nine + n(values.overFee);
}

// ── 검사 ──

const range = (label: string, min: number, max: number) =>
  `${label} ${formatAmount(min)}원 이상 ${formatAmount(max)}원 이하로 입력해 주세요.`;

export const MESSAGES = {
  playedOnRequired: '날짜를 선택해 주세요.',
  playedOnInvalid: '2000년~2099년 사이의 날짜를 선택해 주세요.',
  slotRequired: '부를 선택해 주세요.',
  /** AC-005-4 */
  slotsFull: '이 날은 1·2·3부가 모두 기록돼 있어요. 날짜를 바꿔 주세요.',
  /** AC-008-7 — 서버 422 NINE_EXT_SLOT1_ONLY와 같은 문구 */
  nineExtSlot1Only: '나인추가는 1부에만 기록할 수 있습니다.',
  golfClubRequired: '골프장을 선택해 주세요.',
  caddyFeeRequired: '캐디피를 입력해 주세요.',
  caddyFeeRange: range('캐디피는', FEE_MIN, FEE_MAX),
  overFeeRange: range('오버피는', OVER_FEE_MIN, OVER_FEE_MAX),
  nineExtFeeRequired: '나인추가 금액을 입력해 주세요.',
  nineExtFeeRange: range('나인추가 금액은', FEE_MIN, FEE_MAX),
} as const;

/** 1부가 아닌데 나인추가가 있다 — 횟수를 몰래 지우지 않고 저장을 막는다 (AC-008-7, ui-design §4.5) */
export function hasNineExtSlotConflict(values: RoundFormValues): boolean {
  return values.slot !== null && values.slot !== NINE_EXT_SLOT && values.nineExtCount >= 1;
}

const inRange = (digits: string, min: number, max: number) => {
  const n = Number(digits);
  return Number.isInteger(n) && n >= min && n <= max;
};

/**
 * AC-001-2·3, AC-002-3, AC-008-4·7·10 — 비어 있거나 틀린 칸을 **모두** 돌려준다.
 * `slotsFull`: 그날 1~3부가 모두 기록돼 있음 (AC-005-4)
 */
export function validateRoundForm(values: RoundFormValues, slotsFull: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (values.playedOn === '') errors.playedOn = MESSAGES.playedOnRequired;
  else if (!isCalendarDate(values.playedOn) || !isDateInRange(values.playedOn))
    errors.playedOn = MESSAGES.playedOnInvalid;

  if (values.slot === null) errors.slot = slotsFull ? MESSAGES.slotsFull : MESSAGES.slotRequired;
  else if (hasNineExtSlotConflict(values)) errors.slot = MESSAGES.nineExtSlot1Only;

  if (values.golfClubId === null) errors.golfClubId = MESSAGES.golfClubRequired;

  if (values.caddyFee === '') errors.caddyFee = MESSAGES.caddyFeeRequired;
  else if (!inRange(values.caddyFee, FEE_MIN, FEE_MAX)) errors.caddyFee = MESSAGES.caddyFeeRange;

  if (values.overFee !== '' && !inRange(values.overFee, OVER_FEE_MIN, OVER_FEE_MAX))
    errors.overFee = MESSAGES.overFeeRange;

  if (values.nineExtCount >= 1) {
    if (values.nineExtFee === '') errors.nineExtFee = MESSAGES.nineExtFeeRequired;
    else if (!inRange(values.nineExtFee, FEE_MIN, FEE_MAX))
      errors.nineExtFee = MESSAGES.nineExtFeeRange;
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return FIELD_ORDER.some((field) => errors[field] !== undefined);
}

/**
 * 검사를 통과한 값 → D3 본문.
 * 횟수 ≥ 1이면 `nineExtFee`를 항상 보낸다 — 직접 고친 금액이 그대로 저장되게 (api-spec §8).
 * [없음]이면 `nineExtCount: 0`만 보낸다(금액 생략 → 0, AC-008-8).
 */
export function toCreateRequest(values: RoundFormValues): CreateRoundRequest {
  return {
    playedOn: values.playedOn,
    slot: values.slot!,
    golfClubId: values.golfClubId!,
    caddyFee: Number(values.caddyFee),
    overFee: values.overFee === '' ? 0 : Number(values.overFee),
    nineExtCount: values.nineExtCount,
    ...(values.nineExtCount >= 1 ? { nineExtFee: Number(values.nineExtFee) } : {}),
  };
}

/**
 * SCR-02e 저장 → D4 본문: **바뀐 필드만** (ui-design §4.6, AC-003-1). 바뀐 것이 없으면 null(빈 PATCH는 400).
 * 나인추가 금액은 결과 횟수 ≥ 1이고 금액·캐디피·횟수 중 하나라도 바뀌었으면 늘 보낸다 —
 * 생략하면 서버가 기본 금액으로 다시 계산하므로, 직접 입력한 금액이 그대로 저장되게 (api-spec §8 "`nineExtFee` 생략 시 서버 규칙").
 * 결과 횟수 0이면 금액은 보내지 않는다(서버가 0으로 저장, AC-008-8).
 * 골프장을 바꾸지 않았으면 `golfClubId`를 보내지 않으므로 숨긴 골프장 라운드도 고칠 수 있다 (api-spec D4, AC-004-4).
 */
export function toUpdateRequest(
  original: Round,
  values: RoundFormValues,
): UpdateRoundRequest | null {
  const next = toCreateRequest(values);
  const body: UpdateRoundRequest = {};
  if (next.playedOn !== original.playedOn) body.playedOn = next.playedOn;
  if (next.slot !== original.slot) body.slot = next.slot;
  if (next.golfClubId !== original.golfClub.id) body.golfClubId = next.golfClubId;
  if (next.caddyFee !== original.caddyFee) body.caddyFee = next.caddyFee;
  if (next.overFee !== original.overFee) body.overFee = next.overFee;
  const count = next.nineExtCount ?? 0;
  if (count !== original.nineExtCount) body.nineExtCount = count;
  if (
    count >= 1 &&
    (next.nineExtFee !== original.nineExtFee ||
      body.caddyFee !== undefined ||
      body.nineExtCount !== undefined)
  ) {
    body.nineExtFee = next.nineExtFee;
  }
  return Object.keys(body).length === 0 ? null : body;
}

/** 사용자가 바꾼 것이 있나 — 뒤로 가기 확인 창 ("입력한 내용을 버릴까요?") */
export function isDirty(initial: RoundFormValues, values: RoundFormValues): boolean {
  return (Object.keys(initial) as (keyof RoundFormValues)[]).some(
    (key) => initial[key] !== values[key],
  );
}

// ── 서버 오류 → 화면 (ui-design §1.3, ADR-0008: `code`로만 분기) ──

export interface SaveErrorView {
  fields: FieldErrors;
  banner: FormBanner | null;
  /** 404·422 골프장 → C1 다시 불러오기 */
  refetchGolfClubs: boolean;
  /** 409 → 그날 D1 다시 불러와 사용 중인 부 표시 갱신 (AC-005-3) */
  refetchRoundsOfDay: boolean;
  /** 404 ROUND_NOT_FOUND — 수정 중인 라운드가 없음(다른 기기에서 삭제 등) → "라운드를 찾을 수 없어요" (ui-design §1.3) */
  roundNotFound: boolean;
}

const SAVE_FAILED = '저장하지 못했어요. 다시 저장해 주세요.';
const FORBIDDEN = '허용되지 않은 요청입니다. 앱을 새로고침해 주세요.';

function isRoundField(field: string): field is RoundField {
  return (FIELD_ORDER as string[]).includes(field);
}

export function toSaveErrorView(error: unknown): SaveErrorView {
  const view: SaveErrorView = {
    fields: {},
    banner: null,
    refetchGolfClubs: false,
    refetchRoundsOfDay: false,
    roundNotFound: false,
  };
  if (!(error instanceof ApiRequestError)) {
    view.banner = { message: SAVE_FAILED };
    return view;
  }
  // 깨우기 오버레이에서 [취소] → 입력값 그대로, 아무 안내 없음
  if (error.kind === 'cancelled') return view;
  if (error.kind === 'unavailable') {
    view.banner = { message: SAVE_FAILED };
    return view;
  }

  const detail = error.detail;
  switch (detail?.code) {
    case 'VALIDATION_FAILED': {
      const unmatched: string[] = [];
      for (const f of detail.fields ?? []) {
        if (isRoundField(f.field)) view.fields[f.field] ??= f.message;
        else unmatched.push(f.message);
      }
      if (unmatched.length > 0 || !detail.fields?.length) {
        view.banner = { message: unmatched[0] ?? detail.message, requestId: detail.requestId };
      }
      return view;
    }
    case 'DUPLICATE_ROUND':
      // AC-005-3: 부 칸 아래 "이미 N부 기록이 있습니다." + 그날 기록 다시 불러오기
      view.fields.slot = detail.message;
      view.refetchRoundsOfDay = true;
      return view;
    case 'NINE_EXT_SLOT1_ONLY':
      view.fields.slot = detail.message;
      return view;
    case 'NINE_EXT_FEE_WITHOUT_COUNT':
      view.fields.nineExtFee = detail.message;
      return view;
    case 'ROUND_NOT_FOUND':
      view.roundNotFound = true;
      return view;
    case 'GOLF_CLUB_NOT_FOUND':
    case 'GOLF_CLUB_HIDDEN':
      view.fields.golfClubId = detail.message;
      view.refetchGolfClubs = true;
      return view;
    case 'FORBIDDEN_ORIGIN':
    case 'FORBIDDEN_PROXY':
      view.banner = { message: FORBIDDEN, requestId: detail.requestId };
      return view;
    default:
      view.banner = { message: SAVE_FAILED, requestId: detail?.requestId ?? null };
      return view;
  }
}

/** 주소 `:id` → 라운드 ID. 양의 정수(PostgreSQL integer 범위)가 아니면 null (api-spec §3 `ParseIdPipe`와 같은 규칙) */
export function parseRoundId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2_147_483_647 ? id : null;
}

// ── DLG-01 삭제 (ui-design §4.7) ──

export type DeleteErrorView = { notFound: true } | { notFound: false; banner: FormBanner | null };

/** D5 실패 → 창 안 배너(창은 열린 채). 404는 창을 닫고 "라운드를 찾을 수 없어요" */
export function toDeleteErrorView(error: unknown): DeleteErrorView {
  const failed = '삭제하지 못했어요. 다시 시도해 주세요.';
  if (!(error instanceof ApiRequestError)) return { notFound: false, banner: { message: failed } };
  if (error.kind === 'cancelled') return { notFound: false, banner: null };
  if (error.code === 'ROUND_NOT_FOUND') return { notFound: true };
  if (error.code === 'FORBIDDEN_ORIGIN' || error.code === 'FORBIDDEN_PROXY') {
    return { notFound: false, banner: { message: FORBIDDEN, requestId: error.requestId } };
  }
  return { notFound: false, banner: { message: failed, requestId: error.requestId } };
}
