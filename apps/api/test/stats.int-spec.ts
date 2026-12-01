import { averagePerRound } from '@caddy-haru/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { toUserId } from '../src/common/user-id.js';
import { StatsRepository } from '../src/stats/stats.repository.js';
import { createTestApp, type TestApp, truncateAll } from './support/test-app.js';

// T-I09 정수 집계 — 통계 Repository의 SQL을 실제 PostgreSQL로 직접 (data-model §5, NFR-005)
// API 응답 모양은 T-E19가 본다. 여기서는 SQL 합계가 행별 (캐디피 + 나인추가 + 오버피)를 직접 더한 값과
// 같은지(AC-N005-2), 결과가 정수 문자열인지(소수점 없음, AC-N005-1), 기간·사용자 경계를 본다.
const url = inject('testDatabaseUrl');

interface Row {
  playedOn: string;
  slot: number;
  caddyFee: number;
  overFee?: number;
  nineExtCount?: number;
  nineExtFee?: number;
}

describe.skipIf(!url)('통계 집계 SQL (실제 PostgreSQL)', () => {
  let t: TestApp;
  let repo: StatsRepository;

  beforeAll(async () => {
    t = await createTestApp(url!);
    repo = t.app.get(StatsRepository);
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(async () => {
    await truncateAll(t.pool);
  });

  const insertUser = async (kakaoId: string) =>
    (
      await t.pool.query<{ id: number }>(
        'INSERT INTO users (provider_user_id) VALUES ($1) RETURNING id',
        [kakaoId],
      )
    ).rows[0]!.id;

  const insertClub = async (userId: number) =>
    (
      await t.pool.query<{ id: number }>(
        `INSERT INTO golf_clubs (user_id, name, default_caddy_fee) VALUES ($1, '가나 CC', 150000) RETURNING id`,
        [userId],
      )
    ).rows[0]!.id;

  const insertRounds = async (userId: number, clubId: number, rows: Row[]) => {
    for (const r of rows) {
      await t.pool.query(
        `INSERT INTO rounds (user_id, golf_club_id, played_on, slot, caddy_fee, over_fee, nine_ext_count, nine_ext_fee)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId,
          clubId,
          r.playedOn,
          r.slot,
          r.caddyFee,
          r.overFee ?? 0,
          r.nineExtCount ?? 0,
          r.nineExtFee ?? 0,
        ],
      );
    }
  };

  /** 행을 직접 더한 기대값 (AC-N005-2) */
  const expected = (rows: Row[]) => {
    const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
    return {
      incomeTotal: String(sum((r) => r.caddyFee + (r.nineExtFee ?? 0) + (r.overFee ?? 0))),
      caddyFeeTotal: String(sum((r) => r.caddyFee)),
      nineExtFeeTotal: String(sum((r) => r.nineExtFee ?? 0)),
      overFeeTotal: String(sum((r) => r.overFee ?? 0)),
      roundCount: String(rows.length),
      roundHalfUnits: String(sum((r) => 2 + (r.nineExtCount ?? 0))),
      nineExtCountTotal: String(sum((r) => r.nineExtCount ?? 0)),
    };
  };

  const setup = async (rows: Row[]) => {
    const userId = await insertUser('1001');
    await insertRounds(userId, await insertClub(userId), rows);
    return toUserId(userId);
  };

  it('AC-011-1 3건: SQL 합계 = 행별 합, 평균 170,000', async () => {
    const rows: Row[] = [
      { playedOn: '2026-11-03', slot: 1, caddyFee: 150000 },
      { playedOn: '2026-11-10', slot: 1, caddyFee: 150000, overFee: 20000 },
      { playedOn: '2026-11-17', slot: 2, caddyFee: 160000, overFee: 30000 },
    ];
    const user = await setup(rows);
    const totals = await repo.totals(user, '2026-11-01', '2026-12-01');
    expect(totals).toEqual(expected(rows));
    expect(totals.incomeTotal).toBe('510000');
    expect(averagePerRound(Number(totals.incomeTotal), Number(totals.roundHalfUnits))).toBe(170000);
  });

  it('AC-011-5 나인추가: 반 라운드 5, 평균 168,000', async () => {
    const rows: Row[] = [
      {
        playedOn: '2026-12-03',
        slot: 1,
        caddyFee: 160000,
        nineExtCount: 1,
        nineExtFee: 80000,
        overFee: 20000,
      },
      { playedOn: '2026-12-03', slot: 2, caddyFee: 160000 },
    ];
    const user = await setup(rows);
    const totals = await repo.totals(user, '2026-12-01', '2027-01-01');
    expect(totals).toEqual(expected(rows));
    expect(totals).toMatchObject({
      incomeTotal: '420000',
      roundHalfUnits: '5',
      nineExtCountTotal: '1',
    });
    expect(averagePerRound(420000, 5)).toBe(168000);
    // 날짜별도 같은 식
    expect(await repo.byDay(user, '2026-12-01', '2027-01-01')).toEqual([
      { date: '2026-12-03', roundCount: '2', roundHalfUnits: '5', incomeTotal: '420000' },
    ]);
  });

  it('AC-011-3 나누어떨어지지 않는 평균은 원 단위 반올림 (100,001 ÷ 3 → 33,334)', async () => {
    const rows: Row[] = [
      { playedOn: '2026-10-01', slot: 1, caddyFee: 33333 },
      { playedOn: '2026-10-02', slot: 1, caddyFee: 33334 },
      { playedOn: '2026-10-03', slot: 1, caddyFee: 33334 },
    ];
    const user = await setup(rows);
    const totals = await repo.totals(user, '2026-10-01', '2026-11-01');
    expect(totals.incomeTotal).toBe('100001');
    expect(averagePerRound(Number(totals.incomeTotal), Number(totals.roundHalfUnits))).toBe(33334);
  });

  it('AC-N005-1·2 한 달 최대 금액대(93건, 나인추가 62회): 정수 문자열, 행별 합과 같다', async () => {
    const rows: Row[] = [];
    for (let d = 1; d <= 31; d++) {
      const playedOn = `2026-12-${String(d).padStart(2, '0')}`;
      rows.push({
        playedOn,
        slot: 1,
        caddyFee: 1000000,
        nineExtCount: 2,
        nineExtFee: 1000000,
        overFee: 1000000,
      });
      rows.push({ playedOn, slot: 2, caddyFee: 999999, overFee: 1 });
      rows.push({ playedOn, slot: 3, caddyFee: 1, overFee: 999999 });
    }
    const user = await setup(rows);
    const totals = await repo.totals(user, '2026-12-01', '2027-01-01');
    expect(totals).toEqual(expected(rows));
    expect(totals.incomeTotal).toBe('155000000');
    for (const v of Object.values(totals)) expect(v).toMatch(/^\d+$/);
  });

  it('빈 달은 0 (NULL이 아님), 기간 경계·다른 사용자는 빠진다 (AC-011-2, AC-N003-2)', async () => {
    const user = await setup([
      { playedOn: '2026-11-30', slot: 3, caddyFee: 111111 },
      { playedOn: '2026-12-01', slot: 1, caddyFee: 150000 },
      { playedOn: '2026-12-31', slot: 3, caddyFee: 150000 },
      { playedOn: '2027-01-01', slot: 1, caddyFee: 222222 },
    ]);
    const other = await insertUser('2002');
    await insertRounds(other, await insertClub(other), [
      { playedOn: '2026-12-15', slot: 1, caddyFee: 999999 },
    ]);
    const dec = await repo.totals(user, '2026-12-01', '2027-01-01');
    expect(dec).toMatchObject({ incomeTotal: '300000', roundCount: '2' });
    expect(await repo.totals(user, '2026-09-01', '2026-10-01')).toEqual({
      incomeTotal: '0',
      caddyFeeTotal: '0',
      nineExtFeeTotal: '0',
      overFeeTotal: '0',
      roundCount: '0',
      roundHalfUnits: '0',
      nineExtCountTotal: '0',
    });
    expect(averagePerRound(0, 0)).toBeNull();
  });
});
