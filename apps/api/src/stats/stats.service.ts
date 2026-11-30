import { Injectable } from '@nestjs/common';
import {
  type IncomeSummary,
  type MonthlyStatsResponse,
  averagePerRound,
  shiftMonth,
} from '@caddy-haru/shared';
import type { UserId } from '../common/user-id.js';
import { type RawTotals, StatsRepository } from './stats.repository.js';

/** 통계 E1 (FR-010·011, api-spec §9). 계산식은 shared와 같다(NFR-005) */
@Injectable()
export class StatsService {
  constructor(private readonly repo: StatsRepository) {}

  /** E1 — 월 합계 + 날짜별 합계 (AC-010-1·2·5, AC-011-1~5) */
  async monthly(userId: UserId, month: string): Promise<MonthlyStatsResponse> {
    const from = `${month}-01`;
    const to = `${shiftMonth(month, 1)}-01`;
    const [totals, days] = await Promise.all([
      this.repo.totals(userId, from, to),
      this.repo.byDay(userId, from, to),
    ]);
    return {
      month,
      summary: toSummary(totals),
      days: days.map((d) => ({
        date: d.date,
        roundCount: toInt(d.roundCount),
        roundHalfUnits: toInt(d.roundHalfUnits),
        incomeTotal: toInt(d.incomeTotal),
      })),
    };
  }
}

function toSummary(raw: RawTotals): IncomeSummary {
  const incomeTotal = toInt(raw.incomeTotal);
  const roundHalfUnits = toInt(raw.roundHalfUnits);
  return {
    incomeTotal,
    caddyFeeTotal: toInt(raw.caddyFeeTotal),
    nineExtFeeTotal: toInt(raw.nineExtFeeTotal),
    overFeeTotal: toInt(raw.overFeeTotal),
    roundCount: toInt(raw.roundCount),
    roundHalfUnits,
    nineExtCountTotal: toInt(raw.nineExtCountTotal),
    // AC-011-2: 0건이면 null, AC-011-3: 원 단위 반올림(정수 연산)
    averageIncomePerRound: averagePerRound(incomeTotal, roundHalfUnits),
  };
}

/** bigint 문자열 → 정수. 이 규모에서는 안전하지만 넘으면 500으로 드러나게 한다 (data-model §5) */
export function toInt(value: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new Error(`집계 값이 안전한 정수 범위를 넘음: ${value}`);
  return n;
}
