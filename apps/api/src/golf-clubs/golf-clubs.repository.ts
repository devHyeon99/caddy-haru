import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { PG_FOREIGN_KEY_VIOLATION, pgError } from '../common/db-errors.js';
import type { UserId } from '../common/user-id.js';
import { type Db, DatabaseService } from '../database/database.service.js';
import { golfClubs, rounds, users } from '../database/schema.js';

export type GolfClubRecord = Pick<
  typeof golfClubs.$inferSelect,
  'id' | 'name' | 'defaultCaddyFee' | 'isDefault' | 'createdAt' | 'updatedAt'
>;

export interface GolfClubValues {
  name: string;
  defaultCaddyFee: number;
  isDefault: boolean;
}

const columns = {
  id: golfClubs.id,
  name: golfClubs.name,
  defaultCaddyFee: golfClubs.defaultCaddyFee,
  isDefault: golfClubs.isDefault,
  createdAt: golfClubs.createdAt,
  updatedAt: golfClubs.updatedAt,
};

/**
 * 골프장 데이터 접근 (FR-004, data-model §3.3).
 * 규칙(ADR-0005): 모든 메서드의 첫 인자는 `userId`, 모든 쿼리에 `user_id = $userId` (NFR-003).
 * "보이는 골프장"은 `hidden_at IS NULL` — 숨긴 골프장은 C1~C4에서 없는 것과 같다.
 * 유니크 위반(이름 중복)은 그대로 던진다 → Service가 409로 바꾼다.
 */
@Injectable()
export class GolfClubsRepository {
  constructor(private readonly database: DatabaseService) {}

  private visible(userId: UserId, id: number) {
    return and(eq(golfClubs.id, id), eq(golfClubs.userId, userId), isNull(golfClubs.hiddenAt));
  }

  /** C1: 기본 골프장 먼저, 이름은 코드 포인트 순(한글은 가나다순, DB 콜레이션과 무관) */
  async listVisible(userId: UserId): Promise<GolfClubRecord[]> {
    return this.database.db
      .select(columns)
      .from(golfClubs)
      .where(and(eq(golfClubs.userId, userId), isNull(golfClubs.hiddenAt)))
      .orderBy(desc(golfClubs.isDefault), sql`${golfClubs.name} COLLATE "C"`);
  }

  /** C2. `isDefault`면 기존 기본 골프장을 같은 트랜잭션에서 해제한다 (AC-004-3) */
  async insert(userId: UserId, values: GolfClubValues): Promise<GolfClubRecord> {
    return this.database.db.transaction(async (tx) => {
      if (values.isDefault) await clearDefault(tx, userId);
      const [row] = await tx
        .insert(golfClubs)
        .values({ userId, ...values })
        .returning(columns);
      return row!;
    });
  }

  /** C3. 보이는 내 골프장이 아니면 null (→ 404). `defaultCaddyFee`를 바꿔도 rounds는 건드리지 않는다 (FR-007) */
  async update(
    userId: UserId,
    id: number,
    patch: Partial<GolfClubValues>,
  ): Promise<GolfClubRecord | null> {
    return this.database.db.transaction(async (tx) => {
      // 대상이 없으면 아무것도 바꾸지 않는다 (기본 지정 해제가 먼저 일어나면 안 됨)
      const [target] = await tx
        .select({ id: golfClubs.id })
        .from(golfClubs)
        .where(this.visible(userId, id))
        .for('update');
      if (!target) return null;
      if (patch.isDefault) await clearDefault(tx, userId, id);
      const [row] = await tx
        .update(golfClubs)
        .set({ ...patch, updatedAt: sql`now()` })
        .where(this.visible(userId, id))
        .returning(columns);
      return row ?? null;
    });
  }

  /**
   * C4 (AC-004-4·5·6, data-model §3.3).
   * ① 라운드가 없으면 삭제. 확인과 삭제 사이에 라운드가 생기면 복합 FK `RESTRICT`가 DELETE를 막는다 → ②로
   * ② 라운드가 있으면 숨기기(`hidden_at`, 기본 지정 해제)
   * 보이는 내 골프장이 아니면 null (→ 404)
   */
  async deleteOrHide(userId: UserId, id: number): Promise<'deleted' | 'hidden' | null> {
    const db = this.database.db;
    try {
      const deleted = await db
        .delete(golfClubs)
        .where(
          and(
            this.visible(userId, id),
            sql`NOT EXISTS (SELECT 1 FROM ${rounds} WHERE ${rounds.golfClubId} = ${id} AND ${rounds.userId} = ${userId})`,
          ),
        )
        .returning({ id: golfClubs.id });
      if (deleted.length) return 'deleted';
    } catch (err) {
      if (pgError(err)?.code !== PG_FOREIGN_KEY_VIOLATION) throw err;
    }
    const hidden = await db
      .update(golfClubs)
      .set({ hiddenAt: sql`now()`, isDefault: false, updatedAt: sql`now()` })
      .where(this.visible(userId, id))
      .returning({ id: golfClubs.id });
    return hidden.length ? 'hidden' : null;
  }
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * 기본 골프장 해제. 같은 사용자의 기본 지정 변경을 사용자 행 잠금으로 줄 세워
 * 동시 요청이 `golf_clubs_one_default_per_user`에 부딪혀 500이 되지 않게 한다.
 */
async function clearDefault(tx: Tx, userId: UserId, exceptId?: number): Promise<void> {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
  await tx
    .update(golfClubs)
    .set({ isDefault: false, updatedAt: sql`now()` })
    .where(
      and(
        eq(golfClubs.userId, userId),
        eq(golfClubs.isDefault, true),
        exceptId === undefined ? undefined : ne(golfClubs.id, exceptId),
      ),
    );
}
