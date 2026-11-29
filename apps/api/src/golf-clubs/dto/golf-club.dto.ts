import {
  FEE_MAX,
  FEE_MIN,
  GOLF_CLUB_NAME_MAX_LENGTH,
  GOLF_CLUB_NAME_MIN_LENGTH,
  type CreateGolfClubRequest,
  type UpdateGolfClubRequest,
} from '@caddy-haru/shared';
import {
  Bool,
  IntInRange,
  Optional,
  Required,
  TrimmedText,
} from '../../common/validation/field-rules.js';

// api-spec §7 검증 규칙 (C2·C3 공통). userId·hiddenAt 등 다른 필드는 ValidationPipe가 UNKNOWN_FIELD로 거부 (NFR-003)

const nameRule = () =>
  TrimmedText('골프장 이름', GOLF_CLUB_NAME_MIN_LENGTH, GOLF_CLUB_NAME_MAX_LENGTH);
const feeRule = () => IntInRange('기본 캐디피', FEE_MIN, FEE_MAX);

/** C2 (AC-004-1, FR-006) */
export class CreateGolfClubDto implements CreateGolfClubRequest {
  @Required('골프장 이름')
  @nameRule()
  name!: string;

  @Required('기본 캐디피')
  @feeRule()
  defaultCaddyFee!: number;

  @Optional()
  @Bool('기본 골프장')
  isDefault?: boolean;
}

/** C3 — 보낸 필드만 검증한다 */
export class UpdateGolfClubDto implements UpdateGolfClubRequest {
  @Optional()
  @nameRule()
  name?: string;

  @Optional()
  @feeRule()
  defaultCaddyFee?: number;

  @Optional()
  @Bool('기본 골프장')
  isDefault?: boolean;
}
