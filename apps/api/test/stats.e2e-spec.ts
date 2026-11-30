import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { apiClient, expectApiError, loginAs } from './support/http.js';
import { createTestApp, type TestApp, truncateAll } from './support/test-app.js';

// 통계 E1 (FR-010·011, api-spec §9) — T-E19, T-E06·T-E18 E1 부분
const url = inject('testDatabaseUrl');

type Client = () => ReturnType<typeof apiClient>;

const EMPTY_SUMMARY = {
  incomeTotal: 0,
  caddyFeeTotal: 0,
  nineExtFeeTotal: 0,
  overFeeTotal: 0,
  roundCount: 0,
  roundHalfUnits: 0,
  nineExtCountTotal: 0,
  averageIncomePerRound: null,
};

describe.skipIf(!url)('통계 E2E (실제 PostgreSQL)', () => {
  let t: TestApp;
  let a: { cookie: string; userId: number };
  let b: { cookie: string; userId: number };
  let club: number;
  const asA: Client = () => apiClient(t, a.cookie);
  const asB: Client = () => apiClient(t, b.cookie);

  beforeAll(async () => {
    t = await createTestApp(url!);
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(async () => {
    await truncateAll(t.pool);
    t.kakao.users.clear();
    a = await loginAs(t, '1001');
    b = await loginAs(t, '2002');
    club = await createClub(asA, '가나 CC', 160000);
  });

  const createClub = async (who: Client, name: string, defaultCaddyFee = 150000) => {
    const res = await who().post('/api/golf-clubs').send({ name, defaultCaddyFee });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.id as number;
  };

  const createRound = async (who: Client, body: Record<string, unknown>) => {
    const res = await who().post('/api/rounds').send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as { id: number };
  };

  const monthly = (who: Client, month: string) => who().get(`/api/stats/monthly?month=${month}`);

  it('T-E19 AC-011-5·AC-010-5 api-spec 예시: 합계 420,000·반 라운드 5·평균 168,000, 날짜별 합계', async () => {
    await createRound(asA, {
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: club,
      caddyFee: 160000,
      nineExtCount: 1,
      nineExtFee: 80000,
      overFee: 20000,
    });
    await createRound(asA, { playedOn: '2026-12-05', slot: 2, golfClubId: club, caddyFee: 160000 });

    const res = await monthly(asA, '2026-12');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      month: '2026-12',
      summary: {
        incomeTotal: 420000,
        caddyFeeTotal: 320000,
        nineExtFeeTotal: 80000,
        overFeeTotal: 20000,
        roundCount: 2,
        roundHalfUnits: 5,
        nineExtCountTotal: 1,
        averageIncomePerRound: 168000,
      },
      days: [
        { date: '2026-12-03', roundCount: 1, roundHalfUnits: 3, incomeTotal: 260000 },
        { date: '2026-12-05', roundCount: 1, roundHalfUnits: 2, incomeTotal: 160000 },
      ],
    });
  });

  it('T-E19 AC-011-1 11월 3건 → 총수입 510,000·캐디피 460,000·오버피 50,000·3라운드·평균 170,000', async () => {
    const fees = [
      [150000, 0],
      [150000, 20000],
      [160000, 30000],
    ] as const;
    for (const [i, [caddyFee, overFee]] of fees.entries()) {
      await createRound(asA, {
        playedOn: `2026-11-${String(10 + i)}`,
        slot: 1,
        golfClubId: club,
        caddyFee,
        overFee,
      });
    }
    const { body } = await monthly(asA, '2026-11');
    expect(body.summary).toEqual({
      incomeTotal: 510000,
      caddyFeeTotal: 460000,
      nineExtFeeTotal: 0,
      overFeeTotal: 50000,
      roundCount: 3,
      roundHalfUnits: 6,
      nineExtCountTotal: 0,
      averageIncomePerRound: 170000,
    });
  });

  it('AC-010-1 같은 날 여러 부는 한 줄로 합치고, 날짜 오름차순', async () => {
    await createRound(asA, { playedOn: '2026-12-09', slot: 3, golfClubId: club, caddyFee: 100000 });
    await createRound(asA, {
      playedOn: '2026-12-09',
      slot: 1,
      golfClubId: club,
      caddyFee: 160000,
      nineExtCount: 2,
    });
    await createRound(asA, { playedOn: '2026-12-01', slot: 2, golfClubId: club, caddyFee: 150000 });
    const { body } = await monthly(asA, '2026-12');
    expect(body.days).toEqual([
      { date: '2026-12-01', roundCount: 1, roundHalfUnits: 2, incomeTotal: 150000 },
      // 160,000 + 나인추가 2회 자동 160,000 + 100,000
      { date: '2026-12-09', roundCount: 2, roundHalfUnits: 6, incomeTotal: 420000 },
    ]);
  });

  it('T-E19 AC-011-3 나누어떨어지지 않는 평균은 원 단위 반올림', async () => {
    // 100,001 + 100,000 = 200,001 ÷ 2 = 100,000.5 → 100,001
    await createRound(asA, { playedOn: '2026-10-01', slot: 1, golfClubId: club, caddyFee: 100001 });
    await createRound(asA, { playedOn: '2026-10-02', slot: 1, golfClubId: club, caddyFee: 100000 });
    expect((await monthly(asA, '2026-10')).body.summary.averageIncomePerRound).toBe(100001);
  });

  it('T-E19 AC-011-2 라운드가 없는 달 → 0, 평균 null, days 빈 배열', async () => {
    const res = await monthly(asA, '2027-01');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ month: '2027-01', summary: EMPTY_SUMMARY, days: [] });
  });

  it('AC-011-4 미래 날짜도 포함, 달 경계(말일·다음 달 1일)를 정확히 나눈다', async () => {
    await createRound(asA, { playedOn: '2099-12-31', slot: 1, golfClubId: club, caddyFee: 100000 });
    await createRound(asA, { playedOn: '2026-12-31', slot: 1, golfClubId: club, caddyFee: 120000 });
    await createRound(asA, { playedOn: '2027-01-01', slot: 1, golfClubId: club, caddyFee: 130000 });
    await createRound(asA, { playedOn: '2026-11-30', slot: 1, golfClubId: club, caddyFee: 140000 });
    expect((await monthly(asA, '2099-12')).body.summary.incomeTotal).toBe(100000);
    const dec = (await monthly(asA, '2026-12')).body;
    expect(dec.summary.incomeTotal).toBe(120000);
    expect(dec.days.map((d: { date: string }) => d.date)).toEqual(['2026-12-31']);
  });

  it('AC-003-4 삭제·수정이 바로 반영된다 (AC-001-1 즉시 반영)', async () => {
    const r = await createRound(asA, {
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: club,
      caddyFee: 160000,
    });
    await asA().patch(`/api/rounds/${r.id}`).send({ overFee: 10000 });
    expect((await monthly(asA, '2026-12')).body.summary.incomeTotal).toBe(170000);
    await asA().delete(`/api/rounds/${r.id}`);
    expect((await monthly(asA, '2026-12')).body.summary).toEqual(EMPTY_SUMMARY);
  });

  it('AC-004-4 숨긴 골프장의 라운드도 집계에 그대로 포함', async () => {
    await createRound(asA, { playedOn: '2026-12-03', slot: 1, golfClubId: club, caddyFee: 160000 });
    expect((await asA().delete(`/api/golf-clubs/${club}`)).body.result).toBe('hidden');
    expect((await monthly(asA, '2026-12')).body.summary.incomeTotal).toBe(160000);
  });

  it('T-E18 AC-007-1 기본 캐디피를 바꿔도 지난 달 통계는 그대로', async () => {
    await createRound(asA, {
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: club,
      caddyFee: 160000,
      nineExtCount: 1,
    });
    await asA().patch(`/api/golf-clubs/${club}`).send({ defaultCaddyFee: 200000 });
    expect((await monthly(asA, '2026-12')).body.summary).toMatchObject({
      incomeTotal: 240000,
      caddyFeeTotal: 160000,
      nineExtFeeTotal: 80000,
    });
  });

  it('T-E06 AC-N003-2 B의 통계에는 A의 라운드가 없고, 각자 합계가 맞다', async () => {
    await createRound(asA, { playedOn: '2026-12-03', slot: 1, golfClubId: club, caddyFee: 123456 });
    const bClub = await createClub(asB, '다라 GC');
    await createRound(asB, {
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: bClub,
      caddyFee: 150000,
    });

    const bRes = await monthly(asB, '2026-12');
    expect(bRes.body.summary).toMatchObject({ incomeTotal: 150000, roundCount: 1 });
    expect(bRes.body.days).toEqual([
      { date: '2026-12-03', roundCount: 1, roundHalfUnits: 2, incomeTotal: 150000 },
    ]);
    expect(JSON.stringify(bRes.body)).not.toContain('123456');
    expect((await monthly(asA, '2026-12')).body.summary).toMatchObject({
      incomeTotal: 123456,
      roundCount: 1,
    });
  });

  it('400 month 누락·형식 오류·범위 밖, 다른 쿼리(userId) → UNKNOWN_FIELD', async () => {
    const cases: [string, string][] = [
      ['', 'REQUIRED'],
      ['?month=2026-13', 'INVALID_FORMAT'],
      ['?month=2026-1', 'INVALID_FORMAT'],
      ['?month=2026-12-01', 'INVALID_FORMAT'],
      ['?month=1999-12', 'OUT_OF_RANGE'],
      ['?month=2100-01', 'OUT_OF_RANGE'],
    ];
    for (const [query, code] of cases) {
      const res = await asA().get(`/api/stats/monthly${query}`);
      expect(res.status, query).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [{ field: 'month', code }]);
    }
    const injected = await asA().get(`/api/stats/monthly?month=2026-12&userId=${b.userId}`);
    expect(injected.status).toBe(400);
    expectApiError(injected, 'VALIDATION_FAILED', [{ field: 'userId', code: 'UNKNOWN_FIELD' }]);
  });

  it('401 로그인하지 않으면', async () => {
    const res = await apiClient(t).get('/api/stats/monthly?month=2026-12');
    expect(res.status).toBe(401);
    expectApiError(res, 'UNAUTHENTICATED');
  });
});
