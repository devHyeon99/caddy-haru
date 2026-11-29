import { Injectable } from '@nestjs/common';
import type { DeleteGolfClubResponse, GolfClub, GolfClubListResponse } from '@caddy-haru/shared';
import { PG_UNIQUE_VIOLATION, pgError } from '../common/db-errors.js';
import { AppError } from '../common/errors.js';
import type { UserId } from '../common/user-id.js';
import type { CreateGolfClubDto, UpdateGolfClubDto } from './dto/golf-club.dto.js';
import { type GolfClubRecord, GolfClubsRepository } from './golf-clubs.repository.js';

/** 골프장 업무 규칙 (FR-004, FR-006, FR-007, api-spec §7) */
@Injectable()
export class GolfClubsService {
  constructor(private readonly repo: GolfClubsRepository) {}

  /** C1 (AC-004-7: 내 골프장만) */
  async list(userId: UserId): Promise<GolfClubListResponse> {
    return { items: (await this.repo.listVisible(userId)).map(toResponse) };
  }

  /** C2 (AC-004-1·2·3) */
  async create(userId: UserId, dto: CreateGolfClubDto): Promise<GolfClub> {
    const row = await duplicateNameAs409(() =>
      this.repo.insert(userId, {
        name: dto.name,
        defaultCaddyFee: dto.defaultCaddyFee,
        isDefault: dto.isDefault ?? false,
      }),
    );
    return toResponse(row);
  }

  /** C3 (AC-004-2·3, AC-007-1·2·3: 기본 캐디피를 바꿔도 지난 라운드 금액은 그대로) */
  async update(userId: UserId, id: number, dto: UpdateGolfClubDto): Promise<GolfClub> {
    const patch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined),
    ) as UpdateGolfClubDto;
    if (Object.keys(patch).length === 0) {
      throw new AppError('VALIDATION_FAILED', '변경할 항목이 없습니다.');
    }
    const row = await duplicateNameAs409(() => this.repo.update(userId, id, patch));
    if (!row) throw new AppError('GOLF_CLUB_NOT_FOUND'); // 없음·남의 것·숨긴 것 모두 같은 응답 (api-spec §3)
    return toResponse(row);
  }

  /** C4 (AC-004-4·5·6) */
  async remove(userId: UserId, id: number): Promise<DeleteGolfClubResponse> {
    const result = await this.repo.deleteOrHide(userId, id);
    if (!result) throw new AppError('GOLF_CLUB_NOT_FOUND');
    return { id, result };
  }
}

/** 보이는 골프장끼리 이름 중복 → 409 (AC-004-2, Q-026). 다른 유니크 위반은 그대로 500 */
async function duplicateNameAs409<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    const pg = pgError(err);
    if (pg?.code === PG_UNIQUE_VIOLATION && pg.constraint === 'golf_clubs_user_visible_name_key') {
      throw new AppError('DUPLICATE_GOLF_CLUB_NAME');
    }
    throw err;
  }
}

function toResponse(row: GolfClubRecord): GolfClub {
  return {
    id: row.id,
    name: row.name,
    defaultCaddyFee: row.defaultCaddyFee,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
