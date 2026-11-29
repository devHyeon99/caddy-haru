// 골프장 API 타입 — api-spec.md §7 C1~C4 (FR-004, FR-006, FR-007)

/** 응답 객체 `GolfClub`. 숨긴 골프장은 C1~C4로 나오지 않으므로 `hidden` 필드가 없다 */
export interface GolfClub {
  id: number;
  name: string;
  /** 원, 정수 (FR-006) */
  defaultCaddyFee: number;
  isDefault: boolean;
  /** ISO 8601 UTC */
  createdAt: string;
  updatedAt: string;
}

/** C1 `GET /api/golf-clubs` — 기본 골프장 먼저, 그다음 이름 가나다순 */
export interface GolfClubListResponse {
  items: GolfClub[];
}

/** C2 `POST /api/golf-clubs` 본문 */
export interface CreateGolfClubRequest {
  name: string;
  defaultCaddyFee: number;
  isDefault?: boolean;
}

/** C3 `PATCH /api/golf-clubs/:id` 본문 — 보낸 필드만 바꾼다. 빈 본문은 400 */
export type UpdateGolfClubRequest = Partial<CreateGolfClubRequest>;

/** C4 `DELETE /api/golf-clubs/:id` — 라운드가 있으면 `hidden`, 없으면 `deleted` (AC-004-4·6) */
export interface DeleteGolfClubResponse {
  id: number;
  result: 'hidden' | 'deleted';
}
