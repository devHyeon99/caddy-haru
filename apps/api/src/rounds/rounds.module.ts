import { Module } from '@nestjs/common';
import { RoundsController } from './rounds.controller.js';
import { RoundsRepository } from './rounds.repository.js';
import { RoundsService } from './rounds.service.js';

/** FR-001 · FR-002 · FR-003 · FR-005 · FR-008 */
@Module({
  controllers: [RoundsController],
  providers: [RoundsService, RoundsRepository],
})
export class RoundsModule {}
