import {
  FEE_MAX,
  FEE_MIN,
  GOLF_CLUB_NAME_MAX_LENGTH,
  GOLF_CLUB_NAME_MIN_LENGTH,
  type CreateGolfClubRequest,
  type GolfClub,
  type UpdateGolfClubRequest,
} from '@caddy-haru/shared';
import { ApiRequestError } from '../../shared/api/errors';
import { formatAmount } from '../../shared/lib/money';

/**
 * SCR-05f 골프장 추가·수정 폼 — ui-design §4.10, api-spec §7 "검증 규칙 (C2·C3 공통)"
 * 서버와 같은 규칙으로 화면에서 먼저 검사한다. 서버 400·409가 오면 같은 칸에 서버 문구를 보인다(ui-design §1.3).
 */

export interface GolfClubFormValues {
  name: string;
  /** 숫자만 남긴 문자열(`normalizeAmountInput`). 빈 문자열 = 입력 안 함 */
  fee: string;
  isDefault: boolean;
}

export type GolfClubField = 'name' | 'defaultCaddyFee' | 'isDefault';
export type FieldErrors = Partial<Record<GolfClubField, string>>;

/** 폼 위 배너 — 맞는 칸이 없는 오류, 500·네트워크 오류 등 (ui-design §1.3) */
export interface FormBanner {
  message: string;
  requestId?: string | null;
}

export const FIELD_ORDER: GolfClubField[] = ['name', 'defaultCaddyFee', 'isDefault'];

const FEE_RANGE_MESSAGE = `기본 캐디피는 ${formatAmount(FEE_MIN)}원 이상 ${formatAmount(FEE_MAX)}원 이하로 입력해 주세요.`;

/** 글자 수는 코드 포인트로 센다 — 서버 `TrimmedText`, DB `length(btrim(name))`과 같은 기준 */
function charCount(text: string): number {
  return [...text].length;
}

/** AC-004-1, FR-006: 이름 앞뒤 공백 제거 후 1~50자, 기본 캐디피 1~1,000,000원 정수 */
export function validateGolfClubForm(values: GolfClubFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  if (charCount(name) < GOLF_CLUB_NAME_MIN_LENGTH) {
    errors.name = '골프장 이름을 입력해 주세요.';
  } else if (charCount(name) > GOLF_CLUB_NAME_MAX_LENGTH) {
    errors.name = `골프장 이름은 ${GOLF_CLUB_NAME_MAX_LENGTH}자 이하로 입력해 주세요.`;
  }
  if (values.fee === '') {
    errors.defaultCaddyFee = '기본 캐디피를 입력해 주세요.';
  } else {
    const fee = Number(values.fee);
    if (!Number.isInteger(fee) || fee < FEE_MIN || fee > FEE_MAX) {
      errors.defaultCaddyFee = FEE_RANGE_MESSAGE;
    }
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return FIELD_ORDER.some((field) => errors[field] !== undefined);
}

/** 검증을 통과한 값 → C2 본문 */
export function toCreateRequest(values: GolfClubFormValues): CreateGolfClubRequest {
  return {
    name: values.name.trim(),
    defaultCaddyFee: Number(values.fee),
    isDefault: values.isDefault,
  };
}

/**
 * 검증을 통과한 값 → C3 본문. **바뀐 필드만** 넣는다(ui-design §4.10 "수정 저장").
 * 아무것도 바뀌지 않았으면 `null`(빈 본문은 서버가 400이므로 보내지 않는다).
 */
export function toUpdateRequest(
  club: GolfClub,
  values: GolfClubFormValues,
): UpdateGolfClubRequest | null {
  const body: UpdateGolfClubRequest = {};
  const name = values.name.trim();
  const fee = Number(values.fee);
  if (name !== club.name) body.name = name;
  if (fee !== club.defaultCaddyFee) body.defaultCaddyFee = fee;
  if (values.isDefault !== club.isDefault) body.isDefault = values.isDefault;
  return Object.keys(body).length === 0 ? null : body;
}

export function formValuesFrom(club: GolfClub): GolfClubFormValues {
  return { name: club.name, fee: String(club.defaultCaddyFee), isDefault: club.isDefault };
}

export interface SaveErrorView {
  fields: FieldErrors;
  banner: FormBanner | null;
  /** 404: 골프장이 없어졌다(다른 기기에서 삭제 등) → C1을 다시 불러와 "찾을 수 없어요" 화면으로 */
  notFound: boolean;
}

const SAVE_FAILED = '저장하지 못했어요. 다시 저장해 주세요.';
const FORBIDDEN = '허용되지 않은 요청입니다. 앱을 새로고침해 주세요.';

function isGolfClubField(field: string): field is GolfClubField {
  return (FIELD_ORDER as string[]).includes(field);
}

/** 저장(C2·C3) 실패 → 화면 표시 (ui-design §1.3, ADR-0008: `code`로만 분기) */
export function toSaveErrorView(error: unknown): SaveErrorView {
  const view: SaveErrorView = { fields: {}, banner: null, notFound: false };
  if (!(error instanceof ApiRequestError)) {
    view.banner = { message: SAVE_FAILED };
    return view;
  }
  // [취소]를 눌러 보내지 않았다 → 입력값 그대로, 아무 안내 없음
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
        if (isGolfClubField(f.field)) view.fields[f.field] ??= f.message;
        else unmatched.push(f.message);
      }
      if (unmatched.length > 0 || !detail.fields?.length) {
        view.banner = { message: unmatched[0] ?? detail.message, requestId: detail.requestId };
      }
      return view;
    }
    case 'DUPLICATE_GOLF_CLUB_NAME':
      // AC-004-2: 이름 칸 아래 중복 안내
      view.fields.name = detail.message;
      return view;
    case 'GOLF_CLUB_NOT_FOUND':
      view.notFound = true;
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

/** C4 결과 → 토스트 문구 (ui-design §4.7 DLG-02 표) */
export function deleteResultMessage(result: 'hidden' | 'deleted', wasDefault: boolean): string {
  if (result === 'deleted') return '삭제했어요.';
  const hidden = '기록이 있어 목록에서 숨겼어요. 지난 기록에는 그대로 보여요.';
  return wasDefault ? `${hidden} 기본 골프장 지정도 해제됐어요.` : hidden;
}

/** 경로 `:id` → 양의 정수. 서버 규칙(앞자리 0·부호·소수점 불가)과 같게, 아니면 null */
export function parseGolfClubId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2_147_483_647 ? id : null;
}
