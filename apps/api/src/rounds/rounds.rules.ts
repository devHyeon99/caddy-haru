import {
  FEE_MAX,
  FEE_MIN,
  NINE_EXT_SLOT,
  defaultNineExtFee,
  type UpdateRoundRequest,
} from '@caddy-haru/shared';
import { AppError } from '../common/errors.js';

/** 라운드에 저장되는 값 (data-model §3.4). 금액은 모두 복사 저장 (FR-007) */
export interface RoundValues {
  playedOn: string;
  slot: number;
  golfClubId: number;
  caddyFee: number;
  overFee: number;
  nineExtCount: number;
  nineExtFee: number;
}

/** D3의 "기존 값" — 생략한 선택 필드의 기본값 (AC-002-1, AC-008-8) */
const CREATE_DEFAULTS = { overFee: 0, nineExtCount: 0, nineExtFee: 0 } as const;

/**
 * 요청과 기존 값(D3는 기본값)을 합쳐 저장할 결과를 만든다 (api-spec §8 "`nineExtFee` 생략 시 서버 규칙").
 * - 결과 횟수 0 → 금액 0
 * - 금액을 보냄 → 그 값 (AC-008-4 직접 고친 금액)
 * - 금액 생략 + D3이거나 D4에서 캐디피·횟수를 바꿈 → `defaultNineExtFee` (AC-008-1·3·5·9)
 * - 금액 생략 + D4에서 둘 다 안 바꿈 → 기존 값 유지
 */
export function mergeRound(
  existing: RoundValues | undefined,
  input: UpdateRoundRequest,
): RoundValues {
  const base = existing ?? (CREATE_DEFAULTS as Partial<RoundValues>);
  const pick = <K extends keyof RoundValues>(k: K): RoundValues[K] =>
    (input[k] ?? base[k]) as RoundValues[K];

  const caddyFee = pick('caddyFee');
  const nineExtCount = pick('nineExtCount');
  let nineExtFee: number;
  if (nineExtCount === 0) nineExtFee = 0;
  else if (input.nineExtFee !== undefined) nineExtFee = input.nineExtFee;
  else if (!existing || input.caddyFee !== undefined || input.nineExtCount !== undefined)
    nineExtFee = defaultNineExtFee(caddyFee, nineExtCount);
  else nineExtFee = existing.nineExtFee;

  return {
    playedOn: pick('playedOn'),
    slot: pick('slot'),
    golfClubId: pick('golfClubId'),
    caddyFee,
    overFee: pick('overFee'),
    nineExtCount,
    nineExtFee,
  };
}

/**
 * 합친 결과의 형식 검사(400). 횟수 ≥ 1이면 나인추가 금액은 1 ~ 1,000,000 (api-spec §8, data-model CHECK).
 * 금액 0을 직접 보냈거나, 캐디피 1원이라 기본 금액이 ⌊1 ÷ 2⌋ = 0이 되는 경우.
 */
export function assertMergedFormat(merged: RoundValues): void {
  if (merged.nineExtCount >= 1 && (merged.nineExtFee < FEE_MIN || merged.nineExtFee > FEE_MAX)) {
    throw new AppError('VALIDATION_FAILED', undefined, [
      {
        field: 'nineExtFee',
        code: 'OUT_OF_RANGE',
        message: `나인추가 금액은 ${FEE_MIN.toLocaleString('ko-KR')}원 이상 ${FEE_MAX.toLocaleString('ko-KR')}원 이하로 입력해 주세요.`,
      },
    ]);
  }
}

/**
 * 나인추가 업무 규칙(422) — 골프장 확인(404·422 GOLF_CLUB_HIDDEN) 다음에 부른다 (검증 순서 400 → 404 → 422 → 409).
 * - 결과 횟수 0인데 0이 아닌 금액을 보냄 → NINE_EXT_FEE_WITHOUT_COUNT (AC-008-8)
 * - 결과 부가 1부가 아닌데 횟수 ≥ 1 → NINE_EXT_SLOT1_ONLY (AC-008-6·7)
 */
export function assertNineExtRules(merged: RoundValues, input: UpdateRoundRequest): void {
  if (merged.nineExtCount === 0 && input.nineExtFee !== undefined && input.nineExtFee !== 0) {
    throw fieldError('NINE_EXT_FEE_WITHOUT_COUNT', 'nineExtFee');
  }
  if (merged.slot !== NINE_EXT_SLOT && merged.nineExtCount >= 1) {
    throw fieldError('NINE_EXT_SLOT1_ONLY', 'slot');
  }
}

/** 409 DUPLICATE_ROUND — "이미 {N}부 기록이 있습니다." (AC-005-3, AC-003-2) */
export function duplicateRoundError(slot: number): AppError {
  return fieldError('DUPLICATE_ROUND', 'slot', `이미 ${slot}부 기록이 있습니다.`);
}

/** 409·422도 원인 입력란을 `fields`에 붙인다. `fields[].code` = 최상위 code (api-spec §8 D3) */
export function fieldError(
  code:
    'NINE_EXT_FEE_WITHOUT_COUNT' | 'NINE_EXT_SLOT1_ONLY' | 'DUPLICATE_ROUND' | 'GOLF_CLUB_HIDDEN',
  field: string,
  message?: string,
): AppError {
  const base = new AppError(code, message);
  return new AppError(code, base.message, [{ field, code, message: base.message }]);
}
