// 라운드 API 타입 — api-spec.md §8 D1~D5 (FR-001·002·003·005·008)
import type { RoundSlot } from '../domain.js';

/** 라운드 응답 안의 골프장. 숨긴 골프장이어도 이름을 그대로 준다 (AC-004-4, AC-010-3) */
export interface RoundGolfClub {
  id: number;
  name: string;
  hidden: boolean;
}

/** 응답 객체 `Round` */
export interface Round {
  id: number;
  /** `YYYY-MM-DD` */
  playedOn: string;
  slot: RoundSlot;
  golfClub: RoundGolfClub;
  /** 원, 정수 — 입력 당시 금액을 복사 저장 (FR-007) */
  caddyFee: number;
  /** 0~2, 1부만 1 이상 (FR-008) */
  nineExtCount: number;
  nineExtFee: number;
  overFee: number;
  /** 파생 값 = caddyFee + nineExtFee + overFee (저장하지 않음, AC-008-2) */
  income: number;
  /** 파생 값 = 2 + nineExtCount (반 라운드 단위, Q-024) */
  roundHalfUnits: number;
  /** ISO 8601 UTC */
  createdAt: string;
  updatedAt: string;
}

/** D1 `GET /api/rounds` — playedOn → slot 오름차순 (AC-005-5) */
export interface RoundListResponse {
  items: Round[];
}

/** D1 쿼리 — `month`·`date` 중 정확히 하나 */
export type RoundListQuery = { month: string; date?: never } | { date: string; month?: never };

/** D3 `POST /api/rounds` 본문. `overFee`·`nineExtCount`는 생략 시 0, `nineExtFee`는 생략 시 기본 금액 */
export interface CreateRoundRequest {
  playedOn: string;
  slot: RoundSlot;
  golfClubId: number;
  caddyFee: number;
  overFee?: number;
  nineExtCount?: number;
  nineExtFee?: number;
}

/** D4 `PATCH /api/rounds/:id` 본문 — 보낸 필드만 바꾸고, 기존 값과 합친 결과를 검증한다. 빈 본문은 400 */
export type UpdateRoundRequest = Partial<CreateRoundRequest>;
