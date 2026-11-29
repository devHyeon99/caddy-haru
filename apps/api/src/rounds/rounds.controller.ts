import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Round, RoundListResponse } from '@caddy-haru/shared';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import type { UserId } from '../common/user-id.js';
import { CreateRoundDto, ListRoundsQueryDto, UpdateRoundDto } from './dto/round.dto.js';
import { RoundsService } from './rounds.service.js';

/** 라운드 D1~D5 (FR-001·002·003·005·008, api-spec §8). 모두 로그인 필요(전역 SessionGuard) */
@Controller('rounds')
export class RoundsController {
  constructor(private readonly service: RoundsService) {}

  /** D1 `?month=YYYY-MM` 또는 `?date=YYYY-MM-DD` */
  @Get()
  list(
    @CurrentUser() userId: UserId,
    @Query() query: ListRoundsQueryDto,
  ): Promise<RoundListResponse> {
    return this.service.list(userId, query);
  }

  /** D2 */
  @Get(':id')
  get(@CurrentUser() userId: UserId, @Param('id', ParseIdPipe) id: number): Promise<Round> {
    return this.service.get(userId, id);
  }

  /** D3 — 201 + Location */
  @Post()
  async create(
    @CurrentUser() userId: UserId,
    @Body() dto: CreateRoundDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Round> {
    const round = await this.service.create(userId, dto);
    res.location(`/api/rounds/${round.id}`);
    return round;
  }

  /** D4 */
  @Patch(':id')
  update(
    @CurrentUser() userId: UserId,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateRoundDto,
  ): Promise<Round> {
    return this.service.update(userId, id, dto);
  }

  /** D5 — 204 */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() userId: UserId, @Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.service.remove(userId, id);
  }
}
