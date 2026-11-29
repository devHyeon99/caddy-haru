import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, lt, sql } from 'drizzle-orm';
import type { UserId } from '../common/user-id.js';
import { type Db, DatabaseService } from '../database/database.service.js';
import { golfClubs, rounds } from '../database/schema.js';
import type { RoundValues } from './rounds.rules.js';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** 트랜잭션 안이면 tx, 밖이면 db */
type Executor = Db | Tx;

/** 라운드 + 골프장 이름·숨김 여부 (응답 `Round`의 재료) */
export interface RoundRecord extends RoundValues {
  id: number;
  golfClubName: string;
  golfClubHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const valueColumns = {
  playedOn: rounds.playedOn,
  slot: rounds.slot,
  golfClubId: rounds.golfClubId,
  caddyFee: rounds.caddyFee,
  overFee: rounds.overFee,
  nineExtCount: rounds.nineExtCount,
  nineExtFee: rounds.nineExtFee,
};

const recordColumns = {
  id: rounds.id,
  ...valueColumns,
  golfClubName: golfClubs.name,
  golfClubHidden: sql<boolean>`${golfClubs.hiddenAt} IS NOT NULL`,
  createdAt: rounds.createdAt,
  updatedAt: rounds.updatedAt,
};

/**
 * 라운드 데이터 접근 (FR-001·002·003·005·008, data-model §3.4).
 * 규칙(ADR-0005): 모든 메서드의 첫 인자는 `userId`, 모든 쿼리에 `rounds.user_id = $userId` (NFR-003).
 * 골프장 조인도 `(golf_club_id, user_id)` 둘 다로 묶는다(복합 FK와 같은 조건).
 * 유니크 위반(같은 날짜·부)·FK 위반은 그대로 던진다 → Service가 409·404로 바꾼다.
 */
@Injectable()
export class RoundsRepository {
  constructor(private readonly database: DatabaseService) {}

  transaction<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
    return this.database.db.transaction(run);
  }

  private mine(userId: UserId, id: number) {
    return and(eq(rounds.id, id), eq(rounds.userId, userId));
  }

  /** 라운드 + 골프장. 조건(`where`)에는 반드시 `rounds.user_id`가 들어간다 */
  private selectRecords(ex: Executor = this.database.db) {
    return ex
      .select(recordColumns)
      .from(rounds)
      .innerJoin(
        golfClubs,
        and(eq(golfClubs.id, rounds.golfClubId), eq(golfClubs.userId, rounds.userId)),
      );
  }

  /** D1: `from` 이상 `to` 미만(`YYYY-MM-DD`), 날짜 → 부 순 (AC-005-5) */
  async listBetween(userId: UserId, from: string, to: string): Promise<RoundRecord[]> {
    return this.selectRecords()
      .where(and(eq(rounds.userId, userId), gte(rounds.playedOn, from), lt(rounds.playedOn, to)))
      .orderBy(asc(rounds.playedOn), asc(rounds.slot));
  }

  /** D2·D3·D4 응답용 1건. 내 라운드가 아니면 null (→ 404) */
  async findById(userId: UserId, id: number, ex?: Executor): Promise<RoundRecord | null> {
    const [row] = await this.selectRecords(ex).where(this.mine(userId, id));
    return row ?? null;
  }

  /** D4: 합친 결과 검증을 위해 행을 잠그고 읽는다. 내 라운드가 아니면 null (→ 404) */
  async lockValues(userId: UserId, id: number, tx: Tx): Promise<RoundValues | null> {
    const [row] = await tx
      .select(valueColumns)
      .from(rounds)
      .where(this.mine(userId, id))
      .for('update');
    return row ?? null;
  }

  /**
   * 내 골프장의 숨김 여부. 없거나 남의 것이면 null (→ 404 GOLF_CLUB_NOT_FOUND, api-spec §3 규칙 2).
   * `FOR SHARE`: 확인과 저장 사이에 C4가 골프장을 숨기거나 지우지 못하게 한다.
   */
  async lockGolfClub(
    userId: UserId,
    golfClubId: number,
    tx: Tx,
  ): Promise<{ hidden: boolean } | null> {
    const [row] = await tx
      .select({ hidden: sql<boolean>`${golfClubs.hiddenAt} IS NOT NULL` })
      .from(golfClubs)
      .where(and(eq(golfClubs.id, golfClubId), eq(golfClubs.userId, userId)))
      .for('share');
    return row ?? null;
  }

  /** D3 */
  async insert(userId: UserId, values: RoundValues, tx: Tx): Promise<number> {
    const [row] = await tx
      .insert(rounds)
      .values({ userId, ...values })
      .returning({ id: rounds.id });
    return row!.id;
  }

  /** D4. 내 라운드가 아니면 false (→ 404) */
  async update(userId: UserId, id: number, values: RoundValues, tx: Tx): Promise<boolean> {
    const rows = await tx
      .update(rounds)
      .set({ ...values, updatedAt: sql`now()` })
      .where(this.mine(userId, id))
      .returning({ id: rounds.id });
    return rows.length > 0;
  }

  /** D5 (물리 삭제). 내 라운드가 아니면 false (→ 404) */
  async delete(userId: UserId, id: number): Promise<boolean> {
    const rows = await this.database.db
      .delete(rounds)
      .where(this.mine(userId, id))
      .returning({ id: rounds.id });
    return rows.length > 0;
  }
}
