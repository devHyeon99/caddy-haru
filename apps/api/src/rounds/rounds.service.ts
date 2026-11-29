import { Injectable } from '@nestjs/common';
import {
  type Round,
  type RoundListResponse,
  type RoundSlot,
  roundHalfUnits,
  roundIncome,
} from '@caddy-haru/shared';
import { PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION, pgError } from '../common/db-errors.js';
import { AppError } from '../common/errors.js';
import type { UserId } from '../common/user-id.js';
import type { CreateRoundDto, ListRoundsQueryDto, UpdateRoundDto } from './dto/round.dto.js';
import { type RoundRecord, RoundsRepository, type Tx } from './rounds.repository.js';
import {
  type RoundValues,
  assertMergedFormat,
  assertNineExtRules,
  duplicateRoundError,
  fieldError,
  mergeRound,
} from './rounds.rules.js';

/**
 * 라운드 업무 규칙 (FR-001·002·003·005·008, api-spec §8).
 * 검증 순서: 400(DTO → 합친 결과 형식) → 404(라운드·골프장 소유) → 422(숨긴 골프장 → 나인추가) → 409(DB 유니크).
 */
@Injectable()
export class RoundsService {
  constructor(private readonly repo: RoundsRepository) {}

  /** D1 — `month`·`date` 중 정확히 하나 (AC-010-2·3, AC-005-5, AC-N003-2) */
  async list(userId: UserId, query: ListRoundsQueryDto): Promise<RoundListResponse> {
    const { month, date } = query;
    if ((month === undefined) === (date === undefined)) {
      throw new AppError('VALIDATION_FAILED', 'month 또는 date 중 하나만 보내 주세요.');
    }
    const [from, to] = month ? [`${month}-01`, nextMonthStart(month)] : [date!, nextDay(date!)];
    const rows = await this.repo.listBetween(userId, from, to);
    return { items: rows.map(toResponse) };
  }

  /** D2 (AC-N003-1: 없음·남의 것 같은 응답) */
  async get(userId: UserId, id: number): Promise<Round> {
    const row = await this.repo.findById(userId, id);
    if (!row) throw new AppError('ROUND_NOT_FOUND');
    return toResponse(row);
  }

  /** D3 (AC-001-1·4, AC-002-1·2, AC-005-3, AC-008-1~4·6~10) */
  async create(userId: UserId, dto: CreateRoundDto): Promise<Round> {
    const input = definedOnly(dto);
    const merged = mergeRound(undefined, input);
    assertMergedFormat(merged);
    const row = await this.saving(
      () => merged,
      () =>
        this.repo.transaction(async (tx) => {
          await this.assertSelectableClub(userId, merged.golfClubId, tx);
          assertNineExtRules(merged, input);
          const id = await this.repo.insert(userId, merged, tx);
          return this.repo.findById(userId, id, tx);
        }),
    );
    return toResponse(row!);
  }

  /** D4 — 보낸 필드만 바꾸되 기존 값과 합친 결과 전체를 검증 (AC-003-1·2, AC-008-5·7) */
  async update(userId: UserId, id: number, dto: UpdateRoundDto): Promise<Round> {
    const input = definedOnly(dto);
    if (Object.keys(input).length === 0) {
      throw new AppError('VALIDATION_FAILED', '변경할 항목이 없습니다.');
    }
    let merged: RoundValues | undefined;
    const row = await this.saving(
      () => merged,
      () =>
        this.repo.transaction(async (tx) => {
          const existing = await this.repo.lockValues(userId, id, tx);
          if (!existing) throw new AppError('ROUND_NOT_FOUND');
          merged = mergeRound(existing, input);
          assertMergedFormat(merged);
          // 이미 숨긴 골프장에 연결된 라운드는 골프장을 바꾸지 않는 한 그대로 수정 가능 (api-spec §8)
          if (merged.golfClubId !== existing.golfClubId) {
            await this.assertSelectableClub(userId, merged.golfClubId, tx);
          }
          assertNineExtRules(merged, input);
          if (!(await this.repo.update(userId, id, merged, tx))) {
            throw new AppError('ROUND_NOT_FOUND');
          }
          return this.repo.findById(userId, id, tx);
        }),
    );
    return toResponse(row!);
  }

  /** D5 (AC-003-3·4) — 확인 창은 SPA 책임, 서버는 바로 지운다 */
  async remove(userId: UserId, id: number): Promise<void> {
    if (!(await this.repo.delete(userId, id))) throw new AppError('ROUND_NOT_FOUND');
  }

  /** 본문의 golfClubId: 없음·남의 것 → 404, 숨김 → 422 (AC-N003-1, AC-004-4) */
  private async assertSelectableClub(userId: UserId, golfClubId: number, tx: Tx): Promise<void> {
    const club = await this.repo.lockGolfClub(userId, golfClubId, tx);
    if (!club) throw new AppError('GOLF_CLUB_NOT_FOUND');
    if (club.hidden) throw fieldError('GOLF_CLUB_HIDDEN', 'golfClubId');
  }

  /**
   * DB 제약 위반을 API 오류로 바꾼다.
   * - 같은 날짜·부(`rounds_user_date_slot_key`) → 409 — 동시 요청도 DB가 하나만 통과시킨다 (AC-005-3)
   * - 복합 FK(`rounds_club_user_fk`) → 404 — `FOR SHARE`로 막지만 마지막 방어선 (ADR-0005)
   */
  private async saving<T>(
    merged: () => RoundValues | undefined,
    run: () => Promise<T>,
  ): Promise<T> {
    try {
      return await run();
    } catch (err) {
      const pg = pgError(err);
      if (pg?.code === PG_UNIQUE_VIOLATION && pg.constraint === 'rounds_user_date_slot_key') {
        throw duplicateRoundError(merged()?.slot ?? 0);
      }
      if (pg?.code === PG_FOREIGN_KEY_VIOLATION && pg.constraint === 'rounds_club_user_fk') {
        throw new AppError('GOLF_CLUB_NOT_FOUND');
      }
      throw err;
    }
  }
}

/** class-transformer가 만든 DTO에서 보내지 않은 필드(undefined)를 뺀다 */
function definedOnly<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** `YYYY-MM` → 다음 달 1일 `YYYY-MM-DD` */
function nextMonthStart(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` → 다음 날 */
function nextDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

function toResponse(row: RoundRecord): Round {
  return {
    id: row.id,
    playedOn: row.playedOn,
    slot: row.slot as RoundSlot,
    golfClub: { id: row.golfClubId, name: row.golfClubName, hidden: row.golfClubHidden },
    caddyFee: row.caddyFee,
    nineExtCount: row.nineExtCount,
    nineExtFee: row.nineExtFee,
    overFee: row.overFee,
    income: roundIncome(row), // 파생 값, 저장하지 않음 (AC-008-2)
    roundHalfUnits: roundHalfUnits(row.nineExtCount), // Q-024
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
