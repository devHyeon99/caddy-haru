import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { apiClient, expectApiError, listRoutes, loginAs } from './support/http.js';
import { createTestApp, TEST_ENV, type TestApp, truncateAll } from './support/test-app.js';

// T-E10 Origin 검사 — 상태를 바꾸는 모든 라우트 (architecture §4.1, api-spec §1.2, NFR-003)
// 경로별 테스트(auth·golf-clubs·rounds)는 POST만 다뤘다. 여기서는 라우트 목록을 읽어 PATCH·DELETE까지 전부 돈다.
const url = inject('testDatabaseUrl');

/**
 * 상태를 바꾸는 라우트마다, Origin만 맞으면 성공했을 요청 본문.
 * 새 POST·PATCH·DELETE 라우트를 만들고 여기 넣지 않으면 첫 테스트가 실패한다.
 */
const WRITE_ROUTES: Record<string, Record<string, unknown> | undefined> = {
  'post /api/auth/logout': undefined,
  'post /api/golf-clubs': { name: '다라 GC', defaultCaddyFee: 160000 },
  'patch /api/golf-clubs/:id': { defaultCaddyFee: 1 },
  'delete /api/golf-clubs/:id': undefined,
  'post /api/rounds': { playedOn: '2026-12-04', slot: 1, golfClubId: 0, caddyFee: 150000 },
  'patch /api/rounds/:id': { caddyFee: 1 },
  'delete /api/rounds/:id': undefined,
};

describe.skipIf(!url)('Origin 검사 E2E (실제 PostgreSQL)', () => {
  let t: TestApp;
  let a: { cookie: string; userId: number };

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
  });

  const writeRoutes = () =>
    listRoutes(t)
      .filter((r) => r.method !== 'get')
      .map((r) => `${r.method} ${r.path}`)
      .sort();

  /** A의 골프장 + 라운드 (정상 Origin으로 만든다) */
  const seed = async () => {
    const asA = apiClient(t, a.cookie);
    const club = await asA
      .post('/api/golf-clubs')
      .send({ name: '가나 CC', defaultCaddyFee: 150000, isDefault: true });
    expect(club.status).toBe(201);
    const round = await asA
      .post('/api/rounds')
      .send({ playedOn: '2026-12-03', slot: 1, golfClubId: club.body.id, caddyFee: 150000 });
    expect(round.status).toBe(201);
    return { golfClub: club.body.id as number, round: round.body.id as number };
  };

  const snapshot = async () => ({
    clubs: (await t.pool.query('SELECT * FROM golf_clubs ORDER BY id')).rows,
    rounds: (await t.pool.query('SELECT * FROM rounds ORDER BY id')).rows,
    sessions: (
      await t.pool.query('SELECT token_hash, expires_at FROM sessions ORDER BY token_hash')
    ).rows,
  });

  it('T-E10 상태를 바꾸는 라우트는 모두 표에 있다 (새 라우트 누락 감지)', () => {
    expect(writeRoutes()).toEqual(Object.keys(WRITE_ROUTES).sort());
  });

  const cases = Object.keys(WRITE_ROUTES).flatMap((key) => [
    { key, label: '다른 Origin', origin: 'https://evil.example' as string | undefined },
    { key, label: 'Origin 없음', origin: undefined },
  ]);

  it.each(cases)('T-E10 $key — $label → 403 FORBIDDEN_ORIGIN, 데이터·세션 그대로', async (c) => {
    const ids = await seed();
    const before = await snapshot();
    const [method, template] = c.key.split(' ') as ['post' | 'patch' | 'delete', string];
    const path = template.replace(
      ':id',
      String(template.startsWith('/api/golf-clubs') ? ids.golfClub : ids.round),
    );
    const body = WRITE_ROUTES[c.key];
    const http = request(t.app.getHttpServer());
    const req = http[method](path)
      .set('X-Proxy-Secret', TEST_ENV.PROXY_SECRET)
      .set('Cookie', a.cookie);
    if (c.origin) req.set('Origin', c.origin);
    const res = await (body
      ? req.send(c.key === 'post /api/rounds' ? { ...body, golfClubId: ids.golfClub } : body)
      : req);

    expect(res.status).toBe(403);
    expectApiError(res, 'FORBIDDEN_ORIGIN');
    expect(await snapshot()).toEqual(before);
  });

  it('같은 요청도 앱 Origin이면 통과한다 (표의 본문이 유효한지 확인)', async () => {
    const ids = await seed();
    const asA = apiClient(t, a.cookie);
    expect((await asA.patch(`/api/rounds/${ids.round}`).send({ caddyFee: 1 })).status).toBe(200);
    expect((await asA.delete(`/api/rounds/${ids.round}`)).status).toBe(204);
    expect(
      (await asA.patch(`/api/golf-clubs/${ids.golfClub}`).send({ defaultCaddyFee: 1 })).status,
    ).toBe(200);
    expect((await asA.delete(`/api/golf-clubs/${ids.golfClub}`)).status).toBe(200);
  });
});
