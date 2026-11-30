import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, lt, sql } from 'drizzle-orm';
import type { UserId } from '../common/user-id.js';
import { DatabaseService } from '../database/database.service.js';
import { rounds } from '../database/schema.js';

/**
 * SUM·COUNT 결과(node-postgres는 bigint를 문자열로 준다, data-model §5).
 * Service가 `Number()`로 바꾸며 `Number.isSafeInteger`를 확인한다.
 */
export interface RawTotals {
  incomeTotal: string;
  caddyFeeTotal: string;
  nineExtFeeTotal: string;
  overFeeTotal: string;
  roundCount: string;
  roundHalfUnits: string;
  nineExtCountTotal: string;
}

export interface RawDayTotals {
  date: string;
  roundCount: string;
  roundHalfUnits: string;
  incomeTotal: string;
}

const income = sql`${rounds.caddyFee} + ${rounds.nineExtFee} + ${rounds.overFee}`;
const halfUnits = sql`2 + ${rounds.nineExtCount}`;
const sumText = (expr: ReturnType<typeof sql>) => sql<string>`COALESCE(SUM(${expr}), 0)::text`;

/**
 * 통계 집계 (FR-010·011, data-model §5 대표 쿼리).
 * 규칙(ADR-0005): 첫 인자 `userId`, 모든 쿼리에 `rounds.user_id = $userId` (AC-N003-2).
 * 기간은 `from` 이상 `to` 미만 — 미래 날짜도 그대로 포함 (AC-011-4).
 */
@Injectable()
export class StatsRepository {
  constructor(private readonly database: DatabaseService) {}

  private between(userId: UserId, from: string, to: string) {
    return and(eq(rounds.userId, userId), gte(rounds.playedOn, from), lt(rounds.playedOn, to));
  }

  async totals(userId: UserId, from: string, to: string): Promise<RawTotals> {
    const [row] = await this.database.db
      .select({
        incomeTotal: sumText(income),
        caddyFeeTotal: sumText(sql`${rounds.caddyFee}`),
        nineExtFeeTotal: sumText(sql`${rounds.nineExtFee}`),
        overFeeTotal: sumText(sql`${rounds.overFee}`),
        roundCount: sql<string>`COUNT(*)::text`,
        roundHalfUnits: sumText(halfUnits),
        nineExtCountTotal: sumText(sql`${rounds.nineExtCount}`),
      })
      .from(rounds)
      .where(this.between(userId, from, to));
    return row!;
  }

  /** 라운드가 있는 날짜만, 날짜 오름차순 (AC-010-1·5) */
  async byDay(userId: UserId, from: string, to: string): Promise<RawDayTotals[]> {
    return this.database.db
      .select({
        date: rounds.playedOn,
        roundCount: sql<string>`COUNT(*)::text`,
        roundHalfUnits: sumText(halfUnits),
        incomeTotal: sumText(income),
      })
      .from(rounds)
      .where(this.between(userId, from, to))
      .groupBy(rounds.playedOn)
      .orderBy(asc(rounds.playedOn));
  }
}
