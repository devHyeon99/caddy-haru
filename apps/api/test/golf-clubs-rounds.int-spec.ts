import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { truncateAll } from './support/test-app.js';

// data-model.md §4 DDL ↔ 실제 DB: golf_clubs·rounds 제약 (test-plan T-I01~08·10)
const url = inject('testDatabaseUrl');

describe.skipIf(!url)('golf_clubs·rounds 스키마 (실제 PostgreSQL)', () => {
  let pool: pg.Pool;

  beforeAll(() => {
    pool = new pg.Pool({ connectionString: url!, max: 1 });
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await truncateAll(pool);
  });

  const insertUser = async (kakaoId: string) =>
    (
      await pool.query<{ id: number }>(
        'INSERT INTO users (provider_user_id) VALUES ($1) RETURNING id',
        [kakaoId],
      )
    ).rows[0]!.id;

  const insertClub = async (
    userId: number,
    name: string,
    opts: { isDefault?: boolean; hidden?: boolean } = {},
  ) =>
    (
      await pool.query<{ id: number }>(
        `INSERT INTO golf_clubs (user_id, name, default_caddy_fee, is_default, hidden_at)
         VALUES ($1, $2, 150000, $3, $4) RETURNING id`,
        [userId, name, opts.isDefault ?? false, opts.hidden ? new Date() : null],
      )
    ).rows[0]!.id;

  interface RoundInput {
    userId: number;
    clubId: number;
    playedOn?: string;
    slot?: number;
    caddyFee?: number;
    overFee?: number;
    nineExtCount?: number;
    nineExtFee?: number;
  }
  const insertRound = (r: RoundInput) =>
    pool.query(
      `INSERT INTO rounds (user_id, golf_club_id, played_on, slot, caddy_fee, over_fee, nine_ext_count, nine_ext_fee)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        r.userId,
        r.clubId,
        r.playedOn ?? '2026-12-01',
        r.slot ?? 1,
        r.caddyFee ?? 150000,
        r.overFee ?? 0,
        r.nineExtCount ?? 0,
        r.nineExtFee ?? 0,
      ],
    );

  it('T-I10 제약·인덱스 이름이 data-model §4와 같다 (golf_clubs·rounds)', async () => {
    const { rows: constraints } = await pool.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint
       WHERE conrelid IN ('golf_clubs'::regclass, 'rounds'::regclass) ORDER BY conname`,
    );
    expect(constraints.map((c) => c.conname)).toEqual([
      'golf_clubs_default_caddy_fee_check',
      'golf_clubs_hidden_not_default',
      'golf_clubs_id_user_id_key',
      'golf_clubs_name_check',
      'golf_clubs_pkey',
      'golf_clubs_user_id_fkey',
      'rounds_caddy_fee_check',
      'rounds_club_user_fk',
      'rounds_nine_ext_count_check',
      'rounds_nine_ext_fee_consistent',
      'rounds_nine_ext_slot1_only',
      'rounds_over_fee_check',
      'rounds_pkey',
      'rounds_slot_check',
      'rounds_user_date_slot_key',
      'rounds_user_id_fkey',
    ]);
    const { rows: indexes } = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE tablename IN ('golf_clubs', 'rounds') ORDER BY indexname`,
    );
    expect(indexes.map((i) => i.indexname)).toEqual([
      'golf_clubs_id_user_id_key',
      'golf_clubs_one_default_per_user',
      'golf_clubs_pkey',
      'golf_clubs_user_visible_name_key',
      'rounds_golf_club_idx',
      'rounds_pkey',
      'rounds_user_date_slot_key',
    ]);
    // FK 삭제 동작: 사용자 → CASCADE('c'), 골프장 → RESTRICT('r')
    const { rows: fks } = await pool.query<{ conname: string; confdeltype: string }>(
      `SELECT conname, confdeltype FROM pg_constraint WHERE contype = 'f'
       AND conrelid IN ('golf_clubs'::regclass, 'rounds'::regclass) ORDER BY conname`,
    );
    expect(fks).toEqual([
      { conname: 'golf_clubs_user_id_fkey', confdeltype: 'c' },
      { conname: 'rounds_club_user_fk', confdeltype: 'r' },
      { conname: 'rounds_user_id_fkey', confdeltype: 'c' },
    ]);
  });

  it('T-I01 같은 날짜·부는 한 번만 (AC-005-3, AC-003-2)', async () => {
    const a = await insertUser('a');
    const club = await insertClub(a, '가나 CC');
    await insertRound({ userId: a, clubId: club, slot: 1 });
    await expect(insertRound({ userId: a, clubId: club, slot: 1 })).rejects.toMatchObject({
      constraint: 'rounds_user_date_slot_key',
    });
    await insertRound({ userId: a, clubId: club, slot: 2 });
  });

  it('T-I02 다른 사용자는 같은 날짜·부를 각각 저장할 수 있다 (AC-005-3, NFR-003)', async () => {
    const a = await insertUser('a');
    const b = await insertUser('b');
    await insertRound({ userId: a, clubId: await insertClub(a, '가나 CC') });
    await insertRound({ userId: b, clubId: await insertClub(b, '가나 CC') });
  });

  it('T-I03 나인추가 CHECK (AC-008-7·8·10)', async () => {
    const a = await insertUser('a');
    const clubId = await insertClub(a, '가나 CC');
    const base = { userId: a, clubId };
    await expect(
      insertRound({ ...base, slot: 2, nineExtCount: 1, nineExtFee: 75000 }),
    ).rejects.toMatchObject({ constraint: 'rounds_nine_ext_slot1_only' });
    await expect(
      insertRound({ ...base, nineExtCount: 3, nineExtFee: 75000 }),
    ).rejects.toMatchObject({ constraint: 'rounds_nine_ext_count_check' });
    await expect(insertRound({ ...base, nineExtCount: 1, nineExtFee: 0 })).rejects.toMatchObject({
      constraint: 'rounds_nine_ext_fee_consistent',
    });
    await expect(insertRound({ ...base, nineExtCount: 0, nineExtFee: 1 })).rejects.toMatchObject({
      constraint: 'rounds_nine_ext_fee_consistent',
    });
    await insertRound({ ...base, nineExtCount: 2, nineExtFee: 150000 });
  });

  it('T-I04 금액 CHECK (AC-001-3, AC-002-3)', async () => {
    const a = await insertUser('a');
    const clubId = await insertClub(a, '가나 CC');
    const base = { userId: a, clubId };
    for (const caddyFee of [0, 1_000_001]) {
      await expect(insertRound({ ...base, caddyFee })).rejects.toMatchObject({
        constraint: 'rounds_caddy_fee_check',
      });
    }
    await expect(insertRound({ ...base, overFee: -1 })).rejects.toMatchObject({
      constraint: 'rounds_over_fee_check',
    });
    await expect(
      pool.query(`INSERT INTO golf_clubs (user_id, name, default_caddy_fee) VALUES ($1, 'x', 0)`, [
        a,
      ]),
    ).rejects.toMatchObject({ constraint: 'golf_clubs_default_caddy_fee_check' });
  });

  it('T-I05 B의 라운드에 A의 골프장 ID → 복합 FK 위반 (AC-N003-1)', async () => {
    const a = await insertUser('a');
    const b = await insertUser('b');
    const aClub = await insertClub(a, '가나 CC');
    await expect(insertRound({ userId: b, clubId: aClub })).rejects.toMatchObject({
      constraint: 'rounds_club_user_fk',
    });
  });

  it('T-I06 라운드 있는 골프장 DELETE → RESTRICT, 라운드 없으면 삭제된다 (AC-004-4·6)', async () => {
    const a = await insertUser('a');
    const used = await insertClub(a, '가나 CC');
    const unused = await insertClub(a, '다라 GC');
    await insertRound({ userId: a, clubId: used });
    await expect(pool.query('DELETE FROM golf_clubs WHERE id = $1', [used])).rejects.toMatchObject({
      code: '23503',
      constraint: 'rounds_club_user_fk',
    });
    const { rowCount } = await pool.query('DELETE FROM golf_clubs WHERE id = $1', [unused]);
    expect(rowCount).toBe(1);
  });

  it('T-I07 보이는 골프장끼리 이름 중복 금지, 숨긴 이름은 다시 쓸 수 있다 (AC-004-2, Q-026)', async () => {
    const a = await insertUser('a');
    const b = await insertUser('b');
    await insertClub(a, '가나 CC');
    await expect(insertClub(a, '가나 CC')).rejects.toMatchObject({
      constraint: 'golf_clubs_user_visible_name_key',
    });
    await insertClub(a, '가나 cc'); // 대소문자는 다른 이름 (api-spec §7)
    await insertClub(b, '가나 CC'); // 다른 사용자는 같은 이름 가능
    await pool.query(
      `UPDATE golf_clubs SET hidden_at = now() WHERE user_id = $1 AND name = '가나 CC'`,
      [a],
    );
    await insertClub(a, '가나 CC');
    await expect(insertClub(a, '   ')).rejects.toMatchObject({
      constraint: 'golf_clubs_name_check',
    });
    await expect(insertClub(a, 'x'.repeat(51))).rejects.toMatchObject({
      constraint: 'golf_clubs_name_check',
    });
  });

  it('T-I08 기본 골프장은 하나, 숨긴 골프장은 기본일 수 없다 (AC-004-3·5)', async () => {
    const a = await insertUser('a');
    const b = await insertUser('b');
    await insertClub(a, '가나 CC', { isDefault: true });
    await expect(insertClub(a, '다라 GC', { isDefault: true })).rejects.toMatchObject({
      constraint: 'golf_clubs_one_default_per_user',
    });
    await insertClub(b, '가나 CC', { isDefault: true });
    await expect(insertClub(a, '마바 CC', { isDefault: true, hidden: true })).rejects.toMatchObject(
      { constraint: 'golf_clubs_hidden_not_default' },
    );
  });

  it('사용자를 지우면 골프장·라운드도 지워진다 (NFR-003 CASCADE)', async () => {
    const a = await insertUser('a');
    await insertRound({ userId: a, clubId: await insertClub(a, '가나 CC') });
    await pool.query('DELETE FROM users WHERE id = $1', [a]);
    const { rows } = await pool.query(
      'SELECT (SELECT count(*) FROM golf_clubs)::int AS c, (SELECT count(*) FROM rounds)::int AS r',
    );
    expect(rows[0]).toEqual({ c: 0, r: 0 });
  });
});
