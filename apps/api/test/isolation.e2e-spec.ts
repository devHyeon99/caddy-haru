import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { apiClient, expectApiError, listRoutes, loginAs } from './support/http.js';
import { createTestApp, type TestApp, truncateAll } from './support/test-app.js';

// 격리: 경로 ID (NFR-003, ADR-0005, api-spec §3) — 골프장 C3·C4, 라운드 D2·D4·D5
const url = inject('testDatabaseUrl');

/**
 * T-E07: 경로에 `:id`가 있는 라우트는 모두 이 표에 있어야 한다 → 격리 테스트(T-E02·03)가 이 표를 돈다.
 * 새 `:id` 라우트를 만들고 여기 넣지 않으면 T-E07이 실패한다.
 * `target`: 경로의 `:id`가 A의 골프장인지 라운드인지
 */
const ISOLATION_ROUTES = [
  {
    method: 'patch',
    path: '/api/golf-clubs/:id',
    body: { defaultCaddyFee: 1 },
    target: 'golfClub',
    notFound: 'GOLF_CLUB_NOT_FOUND',
  },
  {
    method: 'delete',
    path: '/api/golf-clubs/:id',
    body: undefined,
    target: 'golfClub',
    notFound: 'GOLF_CLUB_NOT_FOUND',
  },
  {
    method: 'get',
    path: '/api/rounds/:id',
    body: undefined,
    target: 'round',
    notFound: 'ROUND_NOT_FOUND',
  },
  {
    method: 'patch',
    path: '/api/rounds/:id',
    body: { caddyFee: 1 },
    target: 'round',
    notFound: 'ROUND_NOT_FOUND',
  },
  {
    method: 'delete',
    path: '/api/rounds/:id',
    body: undefined,
    target: 'round',
    notFound: 'ROUND_NOT_FOUND',
  },
] as const;

describe.skipIf(!url)('격리 E2E (실제 PostgreSQL)', () => {
  let t: TestApp;
  let a: { cookie: string; userId: number };
  let b: { cookie: string; userId: number };
  const asA = () => apiClient(t, a.cookie);
  const asB = () => apiClient(t, b.cookie);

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
  });

  /** A의 골프장 + 라운드(API로 만든다) */
  const seedA = async () => {
    const club = await asA()
      .post('/api/golf-clubs')
      .send({ name: '가나 CC', defaultCaddyFee: 150000, isDefault: true });
    expect(club.status).toBe(201);
    const round = await asA().post('/api/rounds').send({
      playedOn: '2026-12-03',
      slot: 1,
      golfClubId: club.body.id,
      caddyFee: 150000,
      nineExtCount: 1,
    });
    expect(round.status, JSON.stringify(round.body)).toBe(201);
    return { golfClub: club.body.id as number, round: round.body.id as number };
  };

  const snapshot = async () => ({
    clubs: (await t.pool.query('SELECT * FROM golf_clubs ORDER BY id')).rows,
    rounds: (await t.pool.query('SELECT * FROM rounds ORDER BY id')).rows,
  });

  it('T-E07 경로에 :id가 있는 라우트는 모두 격리 표에 있다', () => {
    const idRoutes = listRoutes(t)
      .filter((r) => r.path.includes('/:'))
      .map((r) => `${r.method} ${r.path}`)
      .sort();
    expect(idRoutes).toEqual(ISOLATION_ROUTES.map((r) => `${r.method} ${r.path}`).sort());
  });

  it.each(ISOLATION_ROUTES)(
    'T-E02·T-E03 AC-N003-1 B가 A의 ID로 $method $path → 404, 없는 ID와 응답이 같고 A 데이터는 그대로',
    async (route) => {
      const ids = await seedA();
      const before = await snapshot();

      const call = (id: number) => {
        const req = asB()[route.method](route.path.replace(':id', String(id)));
        return route.body ? req.send(route.body) : req;
      };
      const others = await call(ids[route.target]);
      const missing = await call(999999);
      expect(others.status).toBe(404);
      expectApiError(others, route.notFound);
      const strip = (body: { error: Record<string, unknown> }) => ({
        ...body,
        error: { ...body.error, requestId: undefined },
      });
      expect(strip(others.body)).toEqual(strip(missing.body));
      expect(Object.keys(others.headers).sort()).toEqual(Object.keys(missing.headers).sort());

      expect(await snapshot()).toEqual(before);
    },
  );
});
