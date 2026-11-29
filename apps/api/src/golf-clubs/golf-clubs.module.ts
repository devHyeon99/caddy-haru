import { Module } from '@nestjs/common';
import { GolfClubsController } from './golf-clubs.controller.js';
import { GolfClubsRepository } from './golf-clubs.repository.js';
import { GolfClubsService } from './golf-clubs.service.js';

/** FR-004 · FR-006 · FR-007 */
@Module({
  controllers: [GolfClubsController],
  providers: [GolfClubsService, GolfClubsRepository],
})
export class GolfClubsModule {}
