// Drizzle 스키마 — data-model.md §4 목표 DDL과 일치해야 한다 (ADR-0003).
// 제약 이름도 §4(= PostgreSQL 기본 이름)와 같게 지정한다. T-I10이 실제 DB와 비교한다.
// rounds는 골프장 삭제·숨기기(AC-004-4·6) 판단에 필요해 테이블만 먼저 만든다. 라운드 API는 다음 작업.
import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  foreignKey,
  index,
  integer,
  pgTable,
  smallint,
  text,
  boolean,
  date,
  timestamp,
  uniqueIndex,
  unique,
} from 'drizzle-orm/pg-core';

/** drizzle-orm 0.45에는 bytea 컬럼이 없어 직접 정의한다 (node-postgres는 bytea를 Buffer로 준다) */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

// users (FR-040, data-model §3.1)
export const users = pgTable(
  'users',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    provider: text('provider').notNull().default('kakao'),
    /** 카카오 회원번호 — 64비트 정수라 문자열로 저장 (architecture §4.1) */
    providerUserId: text('provider_user_id').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    check('users_provider_check', sql`${t.provider} = 'kakao'`),
    unique('users_provider_user_key').on(t.provider, t.providerUserId), // AC-040-2
  ],
);

// sessions (ADR-0004, data-model §3.2)
export const sessions = pgTable(
  'sessions',
  {
    /** 쿠키 토큰의 SHA-256 해시. 원본 토큰은 저장하지 않는다 */
    tokenHash: bytea('token_hash').primaryKey(),
    userId: integer('user_id').notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    check('sessions_token_hash_check', sql`octet_length(${t.tokenHash}) = 32`),
    foreignKey({
      name: 'sessions_user_id_fkey',
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete('cascade'),
    index('sessions_user_id_idx').on(t.userId),
  ],
);

// golf_clubs (FR-004, FR-006, Q-018, data-model §3.3)
export const golfClubs = pgTable(
  'golf_clubs',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: integer('user_id').notNull(),
    /** 앞뒤 공백을 제거해 저장한다 (AC-004-1) */
    name: text('name').notNull(),
    defaultCaddyFee: integer('default_caddy_fee').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    /** NULL = 보임. 라운드가 있는 골프장을 "삭제"하면 숨긴 시각을 넣는다 (Q-018) */
    hiddenAt: timestamptz('hidden_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'golf_clubs_user_id_fkey',
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete('cascade'), // NFR-003
    check('golf_clubs_name_check', sql`length(btrim(${t.name})) BETWEEN 1 AND 50`),
    check('golf_clubs_default_caddy_fee_check', sql`${t.defaultCaddyFee} BETWEEN 1 AND 1000000`), // NFR-005
    unique('golf_clubs_id_user_id_key').on(t.id, t.userId), // ADR-0005 복합 FK 참조 대상
    check('golf_clubs_hidden_not_default', sql`NOT (${t.isDefault} AND ${t.hiddenAt} IS NOT NULL)`), // AC-004-5
    uniqueIndex('golf_clubs_one_default_per_user')
      .on(t.userId)
      .where(sql`${t.isDefault}`), // AC-004-3
    uniqueIndex('golf_clubs_user_visible_name_key')
      .on(t.userId, t.name)
      .where(sql`${t.hiddenAt} IS NULL`), // AC-004-2, Q-026
  ],
);

// rounds (FR-001~008, data-model §3.4)
export const rounds = pgTable(
  'rounds',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: integer('user_id').notNull(),
    golfClubId: integer('golf_club_id').notNull(),
    playedOn: date('played_on', { mode: 'string' }).notNull(),
    slot: smallint('slot').notNull(),
    /** FR-007: 입력 당시 금액을 복사 저장 */
    caddyFee: integer('caddy_fee').notNull(),
    overFee: integer('over_fee').notNull().default(0),
    nineExtCount: smallint('nine_ext_count').notNull().default(0),
    nineExtFee: integer('nine_ext_fee').notNull().default(0),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'rounds_user_id_fkey',
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete('cascade'), // NFR-003
    check('rounds_slot_check', sql`${t.slot} BETWEEN 1 AND 3`), // FR-005
    check('rounds_caddy_fee_check', sql`${t.caddyFee} BETWEEN 1 AND 1000000`),
    check('rounds_over_fee_check', sql`${t.overFee} BETWEEN 0 AND 1000000`), // FR-002
    check('rounds_nine_ext_count_check', sql`${t.nineExtCount} BETWEEN 0 AND 2`), // FR-008
    unique('rounds_user_date_slot_key').on(t.userId, t.playedOn, t.slot), // Q-017
    foreignKey({
      name: 'rounds_club_user_fk',
      columns: [t.golfClubId, t.userId],
      foreignColumns: [golfClubs.id, golfClubs.userId],
    }).onDelete('restrict'), // ADR-0005, Q-018
    check('rounds_nine_ext_slot1_only', sql`${t.slot} = 1 OR ${t.nineExtCount} = 0`), // AC-008-7
    check(
      'rounds_nine_ext_fee_consistent',
      sql`(${t.nineExtCount} = 0 AND ${t.nineExtFee} = 0) OR (${t.nineExtCount} >= 1 AND ${t.nineExtFee} BETWEEN 1 AND 1000000)`,
    ), // AC-008-8, NFR-005
    index('rounds_golf_club_idx').on(t.golfClubId, t.userId),
  ],
);
