import { Controller, Get, Query } from '@nestjs/common';
import type { MonthlyStatsResponse } from '@caddy-haru/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { UserId } from '../common/user-id.js';
import { MonthlyStatsQueryDto } from './dto/stats.dto.js';
import { StatsService } from './stats.service.js';

/** 통계 E1 (FR-010·011, api-spec §9). 로그인 필요(전역 SessionGuard) */
@Controller('stats')
export class StatsController {
  constructor(private readonly service: StatsService) {}

  /** E1 `?month=YYYY-MM` — 달력(SCR-03)·통계(SCR-04) */
  @Get('monthly')
  monthly(
    @CurrentUser() userId: UserId,
    @Query() query: MonthlyStatsQueryDto,
  ): Promise<MonthlyStatsResponse> {
    return this.service.monthly(userId, query.month);
  }
}
