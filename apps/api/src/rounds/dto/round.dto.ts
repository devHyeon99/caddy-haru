import {
  FEE_MAX,
  FEE_MIN,
  NINE_EXT_MAX_COUNT,
  OVER_FEE_MAX,
  OVER_FEE_MIN,
  ROUND_SLOTS,
  type CreateRoundRequest,
  type RoundSlot,
  type UpdateRoundRequest,
} from '@caddy-haru/shared';
import {
  CalendarDate,
  Int,
  IntInRange,
  Optional,
  Required,
} from '../../common/validation/field-rules.js';

// api-spec §8 검증 규칙 (D3·D4) — 필드 하나만 보고 판단할 수 있는 400만 여기서 막는다.
// 필드 조합(나인추가 1부만, 횟수 0인데 금액)과 저장된 상태는 Service(rounds.rules.ts)가 본다.
// income·roundHalfUnits·userId 등은 ValidationPipe가 UNKNOWN_FIELD로 거부 (NFR-003)

const INT4_MAX = 2_147_483_647;

const playedOnRule = () => CalendarDate('날짜');
const slotRule = () =>
  Int(
    '부',
    ROUND_SLOTS[0],
    ROUND_SLOTS[ROUND_SLOTS.length - 1]!,
    '부는 1부·2부·3부 중에서 골라 주세요.',
  );
const golfClubIdRule = () => Int('골프장', 1, INT4_MAX, '골프장을 다시 선택해 주세요.');
const caddyFeeRule = () => IntInRange('캐디피', FEE_MIN, FEE_MAX); // AC-001-3
const overFeeRule = () => IntInRange('오버피', OVER_FEE_MIN, OVER_FEE_MAX); // AC-002-3
/** AC-008-10: 3회 이상 → 400 "최대 2회" */
const nineExtCountRule = () =>
  Int(
    '나인추가 횟수',
    0,
    NINE_EXT_MAX_COUNT,
    `나인추가는 최대 ${NINE_EXT_MAX_COUNT}회까지 기록할 수 있습니다.`,
  );
/** 0은 "횟수 0"일 때만 의미가 있다. 횟수 ≥ 1인데 0이면 Service가 400 (AC-008-4, data-model CHECK) */
const nineExtFeeRule = () => IntInRange('나인추가 금액', 0, FEE_MAX);

/** D3 (AC-001-1·2·3·4, AC-002-1·3, AC-008-*) */
export class CreateRoundDto implements CreateRoundRequest {
  @Required('날짜')
  @playedOnRule()
  playedOn!: string;

  @Required('부')
  @slotRule()
  slot!: RoundSlot;

  @Required('골프장')
  @golfClubIdRule()
  golfClubId!: number;

  @Required('캐디피')
  @caddyFeeRule()
  caddyFee!: number;

  @Optional()
  @overFeeRule()
  overFee?: number;

  @Optional()
  @nineExtCountRule()
  nineExtCount?: number;

  @Optional()
  @nineExtFeeRule()
  nineExtFee?: number;
}

/** D4 — 보낸 필드만 검증한다. 합친 결과는 Service가 검증 */
export class UpdateRoundDto implements UpdateRoundRequest {
  @Optional()
  @playedOnRule()
  playedOn?: string;

  @Optional()
  @slotRule()
  slot?: RoundSlot;

  @Optional()
  @golfClubIdRule()
  golfClubId?: number;

  @Optional()
  @caddyFeeRule()
  caddyFee?: number;

  @Optional()
  @overFeeRule()
  overFee?: number;

  @Optional()
  @nineExtCountRule()
  nineExtCount?: number;

  @Optional()
  @nineExtFeeRule()
  nineExtFee?: number;
}

/** D1 쿼리. `month`·`date` 중 정확히 하나는 Service가 확인한다. 다른 쿼리는 UNKNOWN_FIELD */
export class ListRoundsQueryDto {
  @Optional()
  @CalendarDate('월', 'month')
  month?: string;

  @Optional()
  @CalendarDate('날짜')
  date?: string;
}
