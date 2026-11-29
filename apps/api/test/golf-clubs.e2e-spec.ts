import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { apiClient, expectApiError, listRoutes, loginAs } from './support/http.js';
import { createTestApp, type TestApp, truncateAll } from './support/test-app.js';

// 골프장 C1~C4 (FR-004·006·007, api-spec §7) · 격리 (NFR-003, ADR-0005, api-spec §3)
const url = inject('testDatabaseUrl');

/**
 * T-E07: 경로에 `:id`가 있는 라우트는 모두 이 표에 있어야 한다 → 격리 테스트(T-E02·03)가 이 표를 돈다.
 * 라운드 D2·D4·D5는 라운드 구현 때 추가한다.
 */
const ISOLATION_ROUTES = [
  {
    method: 'patch',
    path: '/api/golf-clubs/:id',
    body: { defaultCaddyFee: 1 },
    notFound: 'GOLF_CLUB_NOT_FOUND',
  },
  {
    method: 'delete',
    path: '/api/golf-clubs/:id',
    body: undefined,
    notFound: 'GOLF_CLUB_NOT_FOUND',
  },
] as const;

describe.skipIf(!url)('골프장 E2E (실제 PostgreSQL)', () => {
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

  const create = async (
    who: () => ReturnType<typeof apiClient>,
    body: Record<string, unknown>,
  ): Promise<number> => {
    const res = await who().post('/api/golf-clubs').send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.id as number;
  };

  /** 라운드 API는 아직 없으므로 DB에 직접 넣는다 (복합 FK로 같은 사용자의 골프장만 가능) */
  const insertRound = (
    userId: number,
    golfClubId: number,
    playedOn = '2026-12-01',
    caddyFee = 150000,
  ) =>
    t.pool.query(
      'INSERT INTO rounds (user_id, golf_club_id, played_on, slot, caddy_fee) VALUES ($1, $2, $3, 1, $4)',
      [userId, golfClubId, playedOn, caddyFee],
    );

  const clubRow = async (id: number) =>
    (
      await t.pool.query<{
        name: string;
        default_caddy_fee: number;
        is_default: boolean;
        hidden_at: Date | null;
      }>('SELECT name, default_caddy_fee, is_default, hidden_at FROM golf_clubs WHERE id = $1', [
        id,
      ])
    ).rows[0];

  describe('C2 골프장 추가', () => {
    it('AC-004-1 이름·기본 캐디피로 추가 → 201 + Location, 이름 앞뒤 공백 제거', async () => {
      const res = await asA()
        .post('/api/golf-clubs')
        .send({ name: '  가나 CC ', defaultCaddyFee: 150000 });
      expect(res.status).toBe(201);
      expect(res.headers.location).toBe(`/api/golf-clubs/${res.body.id}`);
      expect(res.body).toEqual({
        id: expect.any(Number),
        name: '가나 CC',
        defaultCaddyFee: 150000,
        isDefault: false,
        createdAt: expect.stringMatching(/Z$/),
        updatedAt: expect.stringMatching(/Z$/),
      });
    });

    it('T-E14 필수 항목이 모두 비면 fields에 한 번에 (AC-001-2와 같은 방식)', async () => {
      const res = await asA().post('/api/golf-clubs').send({});
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [
        { field: 'name', code: 'REQUIRED' },
        { field: 'defaultCaddyFee', code: 'REQUIRED' },
      ]);
    });

    it.each([
      [{ name: '   ', defaultCaddyFee: 150000 }, 'name', 'REQUIRED'],
      [{ name: null, defaultCaddyFee: 150000 }, 'name', 'REQUIRED'],
      [{ name: 'x'.repeat(51), defaultCaddyFee: 150000 }, 'name', 'TOO_LONG'],
      [{ name: 123, defaultCaddyFee: 150000 }, 'name', 'INVALID_TYPE'],
      [{ name: '가나 CC', defaultCaddyFee: 0 }, 'defaultCaddyFee', 'OUT_OF_RANGE'],
      [{ name: '가나 CC', defaultCaddyFee: -1 }, 'defaultCaddyFee', 'OUT_OF_RANGE'],
      [{ name: '가나 CC', defaultCaddyFee: 1_000_001 }, 'defaultCaddyFee', 'OUT_OF_RANGE'],
      [{ name: '가나 CC', defaultCaddyFee: 1.5 }, 'defaultCaddyFee', 'INVALID_TYPE'],
      [{ name: '가나 CC', defaultCaddyFee: '150000' }, 'defaultCaddyFee', 'INVALID_TYPE'],
      [
        { name: '가나 CC', defaultCaddyFee: 150000, isDefault: 'true' },
        'isDefault',
        'INVALID_TYPE',
      ],
    ])('T-E13 %j → 400 %s %s', async (body, field, code) => {
      const res = await asA().post('/api/golf-clubs').send(body);
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [{ field, code }]);
      expect(Number((await t.pool.query('SELECT count(*) FROM golf_clubs')).rows[0].count)).toBe(0);
    });

    it('경계값: 이름 50자(한글), 기본 캐디피 1원·1,000,000원은 저장된다 (NFR-005)', async () => {
      await create(asA, { name: '가'.repeat(50), defaultCaddyFee: 1 });
      await create(asA, { name: '나', defaultCaddyFee: 1_000_000 });
    });

    it.each(['userId', 'hiddenAt', 'id'])(
      'T-E05 본문에 %s → 400 UNKNOWN_FIELD (NFR-003)',
      async (field) => {
        const res = await asA()
          .post('/api/golf-clubs')
          .send({ name: '가나 CC', defaultCaddyFee: 150000, [field]: b.userId });
        expect(res.status).toBe(400);
        expectApiError(res, 'VALIDATION_FAILED', [{ field, code: 'UNKNOWN_FIELD' }]);
      },
    );

    it('JSON이 깨지면 400 INVALID_JSON', async () => {
      const res = await asA()
        .post('/api/golf-clubs')
        .set('Content-Type', 'application/json')
        .send('{"name": "가나');
      expect(res.status).toBe(400);
      expectApiError(res, 'INVALID_JSON');
    });

    it('본문이 객체가 아니면(배열) 400 VALIDATION_FAILED', async () => {
      const res = await asA()
        .post('/api/golf-clubs')
        .send([{ name: '가나 CC', defaultCaddyFee: 1 }]);
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED');
    });

    it('AC-004-2 보이는 골프장과 같은 이름(공백 제거 후) → 409, 대소문자가 다르면 다른 이름', async () => {
      await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      const dup = await asA()
        .post('/api/golf-clubs')
        .send({ name: ' 가나 CC  ', defaultCaddyFee: 160000 });
      expect(dup.status).toBe(409);
      expectApiError(dup, 'DUPLICATE_GOLF_CLUB_NAME');
      await create(asA, { name: '가나 cc', defaultCaddyFee: 150000 });
      await create(asB, { name: '가나 CC', defaultCaddyFee: 150000 }); // 다른 사용자는 같은 이름 가능
    });

    it('AC-004-3 기본 골프장으로 추가하면 기존 기본 지정이 해제된다', async () => {
      const first = await create(asA, {
        name: '가나 CC',
        defaultCaddyFee: 150000,
        isDefault: true,
      });
      const second = await create(asA, {
        name: '다라 GC',
        defaultCaddyFee: 160000,
        isDefault: true,
      });
      expect((await clubRow(first))!.is_default).toBe(false);
      expect((await clubRow(second))!.is_default).toBe(true);
    });

    it('T-E10 Origin이 다르면 403, 저장되지 않는다', async () => {
      const res = await asA()
        .post('/api/golf-clubs')
        .set('Origin', 'https://evil.example')
        .send({ name: '가나 CC', defaultCaddyFee: 150000 });
      expect(res.status).toBe(403);
      expectApiError(res, 'FORBIDDEN_ORIGIN');
      expect(Number((await t.pool.query('SELECT count(*) FROM golf_clubs')).rows[0].count)).toBe(0);
    });
  });

  describe('C1 골프장 목록', () => {
    it('기본 골프장 먼저, 그다음 이름 가나다순. 숨긴 골프장은 없다', async () => {
      await create(asA, { name: '다라 GC', defaultCaddyFee: 160000 });
      await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      await create(asA, { name: '마바 CC', defaultCaddyFee: 170000, isDefault: true });
      const hidden = await create(asA, { name: '아자 CC', defaultCaddyFee: 150000 });
      await insertRound(a.userId, hidden);
      expect((await asA().delete(`/api/golf-clubs/${hidden}`)).body.result).toBe('hidden');

      const res = await asA().get('/api/golf-clubs');
      expect(res.status).toBe(200);
      expect(res.body.items.map((c: { name: string }) => c.name)).toEqual([
        '마바 CC',
        '가나 CC',
        '다라 GC',
      ]);
      expect(res.body.items.filter((c: { isDefault: boolean }) => c.isDefault)).toHaveLength(1);
      expect(res.body.items[0]).toMatchObject({ defaultCaddyFee: 170000, isDefault: true }); // AC-006-1
    });

    it('T-E06 AC-004-7 다른 사용자의 골프장은 보이지 않는다 / 없으면 빈 배열', async () => {
      const aClub = await create(asA, { name: 'A만의 CC', defaultCaddyFee: 123456 });
      const res = await asB().get('/api/golf-clubs');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ items: [] });
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('A만의 CC');
      expect(text).not.toContain('123456');
      expect(text).not.toContain(`"id":${aClub}`);
    });
  });

  describe('C3 골프장 수정', () => {
    it('AC-007-1·2·3 기본 캐디피를 바꿔도 지난 라운드 금액은 그대로', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      await insertRound(a.userId, id, '2026-11-01', 150000);
      const before = await asA().get('/api/golf-clubs');

      const res = await asA().patch(`/api/golf-clubs/${id}`).send({ defaultCaddyFee: 160000 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id, name: '가나 CC', defaultCaddyFee: 160000 });
      expect(Date.parse(res.body.updatedAt)).toBeGreaterThanOrEqual(
        Date.parse(before.body.items[0].updatedAt),
      );
      const { rows } = await t.pool.query('SELECT caddy_fee FROM rounds');
      expect(rows).toEqual([{ caddy_fee: 150000 }]);
    });

    it('보낸 필드만 바꾼다. 이름 변경은 공백 제거, 자기 이름 그대로는 허용', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      const same = await asA().patch(`/api/golf-clubs/${id}`).send({ name: '가나 CC' });
      expect(same.status).toBe(200);
      const renamed = await asA()
        .patch(`/api/golf-clubs/${id}`)
        .send({ name: ' 가나 컨트리클럽 ' });
      expect(renamed.body).toMatchObject({
        name: '가나 컨트리클럽',
        defaultCaddyFee: 150000,
        isDefault: false,
      });
    });

    it('AC-004-2 다른 보이는 골프장 이름으로 바꾸면 409', async () => {
      await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      const id = await create(asA, { name: '다라 GC', defaultCaddyFee: 150000 });
      const res = await asA().patch(`/api/golf-clubs/${id}`).send({ name: '가나 CC' });
      expect(res.status).toBe(409);
      expectApiError(res, 'DUPLICATE_GOLF_CLUB_NAME');
      expect((await clubRow(id))!.name).toBe('다라 GC');
    });

    it('AC-004-3 기본 지정을 옮기면 기존 기본은 해제, false면 이 골프장만 해제', async () => {
      const first = await create(asA, {
        name: '가나 CC',
        defaultCaddyFee: 150000,
        isDefault: true,
      });
      const second = await create(asA, { name: '다라 GC', defaultCaddyFee: 150000 });
      expect(
        (await asA().patch(`/api/golf-clubs/${second}`).send({ isDefault: true })).status,
      ).toBe(200);
      expect((await clubRow(first))!.is_default).toBe(false);
      expect((await clubRow(second))!.is_default).toBe(true);

      const off = await asA().patch(`/api/golf-clubs/${second}`).send({ isDefault: false });
      expect(off.body.isDefault).toBe(false);
      const list = await asA().get('/api/golf-clubs');
      expect(list.body.items.some((c: { isDefault: boolean }) => c.isDefault)).toBe(false);
    });

    it('없는 골프장을 기본으로 지정하려 하면 404, 기존 기본 지정은 그대로', async () => {
      const first = await create(asA, {
        name: '가나 CC',
        defaultCaddyFee: 150000,
        isDefault: true,
      });
      const res = await asA().patch('/api/golf-clubs/999999').send({ isDefault: true });
      expect(res.status).toBe(404);
      expect((await clubRow(first))!.is_default).toBe(true);
    });

    it('빈 본문 → 400, null 값 → 400, 숨긴 골프장 → 404', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      const empty = await asA().patch(`/api/golf-clubs/${id}`).send({});
      expect(empty.status).toBe(400);
      expectApiError(empty, 'VALIDATION_FAILED');
      const nulls = await asA()
        .patch(`/api/golf-clubs/${id}`)
        .send({ name: null, defaultCaddyFee: null });
      expect(nulls.status).toBe(400);
      expectApiError(nulls, 'VALIDATION_FAILED', [
        { field: 'name', code: 'INVALID_TYPE' },
        { field: 'defaultCaddyFee', code: 'INVALID_TYPE' },
      ]);

      await insertRound(a.userId, id);
      await asA().delete(`/api/golf-clubs/${id}`);
      const hidden = await asA().patch(`/api/golf-clubs/${id}`).send({ name: '새 이름' });
      expect(hidden.status).toBe(404);
      expectApiError(hidden, 'GOLF_CLUB_NOT_FOUND');
    });

    it.each(['abc', '0', '-1', '1.5', '01', '99999999999'])(
      '경로 :id가 양의 정수가 아님(%s) → 400',
      async (id) => {
        const res = await asA().patch(`/api/golf-clubs/${id}`).send({ name: 'x' });
        expect(res.status).toBe(400);
        expectApiError(res, 'VALIDATION_FAILED', [{ field: 'id', code: 'INVALID_FORMAT' }]);
      },
    );
  });

  describe('C4 골프장 삭제 또는 숨기기', () => {
    it('AC-004-6 라운드가 없으면 완전히 삭제된다', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      const res = await asA().delete(`/api/golf-clubs/${id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id, result: 'deleted' });
      expect(await clubRow(id)).toBeUndefined();
    });

    it('AC-004-4·5 라운드가 있으면 숨긴다: 목록에서 빠지고, 기본 지정 해제, 라운드는 그대로', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000, isDefault: true });
      await insertRound(a.userId, id);
      const res = await asA().delete(`/api/golf-clubs/${id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id, result: 'hidden' });

      const row = (await clubRow(id))!;
      expect(row.hidden_at).toBeInstanceOf(Date);
      expect(row.is_default).toBe(false);
      expect(row.name).toBe('가나 CC'); // 지난 라운드에는 이름이 그대로 (AC-004-4)
      expect((await asA().get('/api/golf-clubs')).body.items).toEqual([]);
      const { rows } = await t.pool.query('SELECT golf_club_id FROM rounds');
      expect(rows).toEqual([{ golf_club_id: id }]);

      // Q-026: 숨긴 골프장과 같은 이름으로 새로 추가할 수 있다
      await create(asA, { name: '가나 CC', defaultCaddyFee: 160000 });
    });

    it('이미 숨긴 골프장·없는 골프장 → 404', async () => {
      const id = await create(asA, { name: '가나 CC', defaultCaddyFee: 150000 });
      await insertRound(a.userId, id);
      await asA().delete(`/api/golf-clubs/${id}`);
      const again = await asA().delete(`/api/golf-clubs/${id}`);
      expect(again.status).toBe(404);
      expectApiError(again, 'GOLF_CLUB_NOT_FOUND');
      const deleted = await create(asA, { name: '다라 GC', defaultCaddyFee: 150000 });
      await asA().delete(`/api/golf-clubs/${deleted}`);
      expect((await asA().delete(`/api/golf-clubs/${deleted}`)).status).toBe(404);
    });
  });

  describe('격리 (NFR-003)', () => {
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
        const aClub = await create(asA, {
          name: '가나 CC',
          defaultCaddyFee: 150000,
          isDefault: true,
        });
        await insertRound(a.userId, aClub);
        const before = await clubRow(aClub);

        const call = (id: number) => {
          const req = asB()[route.method](route.path.replace(':id', String(id)));
          return route.body ? req.send(route.body) : req;
        };
        const others = await call(aClub);
        const missing = await call(999999);
        expect(others.status).toBe(404);
        expectApiError(others, route.notFound);
        const strip = (body: { error: Record<string, unknown> }) => ({
          ...body,
          error: { ...body.error, requestId: undefined },
        });
        expect(strip(others.body)).toEqual(strip(missing.body));
        expect(Object.keys(others.headers).sort()).toEqual(Object.keys(missing.headers).sort());

        expect(await clubRow(aClub)).toEqual(before);
      },
    );
  });
});
