import { Body, Controller, Delete, Get, Param, Patch, Post, Res } from '@nestjs/common';
import type { DeleteGolfClubResponse, GolfClub, GolfClubListResponse } from '@caddy-haru/shared';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import type { UserId } from '../common/user-id.js';
import { CreateGolfClubDto, UpdateGolfClubDto } from './dto/golf-club.dto.js';
import { GolfClubsService } from './golf-clubs.service.js';

/** 골프장 C1~C4 (FR-004, FR-006, api-spec §7). 모두 로그인 필요(전역 SessionGuard) */
@Controller('golf-clubs')
export class GolfClubsController {
  constructor(private readonly service: GolfClubsService) {}

  /** C1 */
  @Get()
  list(@CurrentUser() userId: UserId): Promise<GolfClubListResponse> {
    return this.service.list(userId);
  }

  /** C2 — 201 + Location */
  @Post()
  async create(
    @CurrentUser() userId: UserId,
    @Body() dto: CreateGolfClubDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GolfClub> {
    const club = await this.service.create(userId, dto);
    res.location(`/api/golf-clubs/${club.id}`);
    return club;
  }

  /** C3 */
  @Patch(':id')
  update(
    @CurrentUser() userId: UserId,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateGolfClubDto,
  ): Promise<GolfClub> {
    return this.service.update(userId, id, dto);
  }

  /** C4 — 200 + 결과(삭제/숨김), 204가 아님 */
  @Delete(':id')
  remove(
    @CurrentUser() userId: UserId,
    @Param('id', ParseIdPipe) id: number,
  ): Promise<DeleteGolfClubResponse> {
    return this.service.remove(userId, id);
  }
}
