import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { apiClient, expectApiError, loginAs } from './support/http.js';
import { createTestApp, type TestApp, truncateAll } from './support/test-app.js';

// 라운드 D1~D5 (FR-001·002·003·005·008, api-spec §8) · 본문 ID 격리 (AC-N003-1·2)
// 경로 ID 격리(D2·D4·D5)는 isolation.e2e-spec.ts의 격리 표에서 함께 돈다
const url = inject('testDatabaseUrl');

type Client = () => ReturnType<typeof apiClient>;

describe.skipIf(!url)('라운드 E2E (실제 PostgreSQL)', () => {
  let t: TestApp;
  let a: { cookie: string; userId: number };
  let b: { cookie: string; userId: number };
  let club: number; // A의 기본 골프장 "가나 CC" (기본 캐디피 160,000)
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

  /** 라운드 하나 등록 (201 확인) */
  const createRound = async (who: Client, body: Record<string, unknown>) => {
    const res = await who().post('/api/rounds').send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as Record<string, unknown> & { id: number };
  };

  const hideClub = async (id: number) => {
    const res = await asA().delete(`/api/golf-clubs/${id}`);
    expect(res.body.result).toBe('hidden');
  };

  const roundCount = async () =>
    Number((await t.pool.query('SELECT count(*) FROM rounds')).rows[0].count);

  const roundRow = async (id: number) =>
    (
      await t.pool.query(
        `SELECT id, user_id, golf_club_id, played_on::text AS played_on, slot, caddy_fee, over_fee,
                nine_ext_count, nine_ext_fee, created_at, updated_at
           FROM rounds WHERE id = $1`,
        [id],
      )
    ).rows[0];

  const minimal = () => ({ playedOn: '2026-12-05', slot: 2, golfClubId: club, caddyFee: 160000 });

  describe('D3 라운드 등록', () => {
    it('AC-001-1·AC-008-2 모든 항목 → 201 + Location, 수입 260,000·1.5라운드(반 라운드 3)', async () => {
      const res = await asA().post('/api/rounds').send({
        playedOn: '2026-12-03',
        slot: 1,
        golfClubId: club,
        caddyFee: 160000,
        nineExtCount: 1,
        nineExtFee: 80000,
        overFee: 20000,
      });
      expect(res.status).toBe(201);
      expect(res.headers.location).toBe(`/api/rounds/${res.body.id}`);
      expect(res.body).toEqual({
        id: expect.any(Number),
        playedOn: '2026-12-03',
        slot: 1,
        golfClub: { id: club, name: '가나 CC', hidden: false },
        caddyFee: 160000,
        nineExtCount: 1,
        nineExtFee: 80000,
        overFee: 20000,
        income: 260000,
        roundHalfUnits: 3,
        createdAt: expect.stringMatching(/Z$/),
        updatedAt: expect.stringMatching(/Z$/),
      });
      // AC-N004-1: 응답 = DB에 커밋된 값. 파생 값(income·roundHalfUnits)은 저장하지 않는다
      expect(await roundRow(res.body.id)).toMatchObject({
        user_id: a.userId,
        golf_club_id: club,
        played_on: '2026-12-03',
        caddy_fee: 160000,
        nine_ext_fee: 80000,
      });
    });

    it('AC-002-1·AC-008-8 오버피·나인추가 생략 → 0원, 반 라운드 2', async () => {
      const r = await createRound(asA, minimal());
      expect(r).toMatchObject({
        overFee: 0,
        nineExtCount: 0,
        nineExtFee: 0,
        income: 160000,
        roundHalfUnits: 2,
      });
    });

    it('AC-001-4 미래 날짜도 저장된다. 경계 2000-01-01·2099-12-31', async () => {
      await createRound(asA, { ...minimal(), playedOn: '2099-12-31' });
      await createRound(asA, { ...minimal(), playedOn: '2000-01-01' });
      await createRound(asA, { ...minimal(), playedOn: '2024-02-29' }); // 윤년
    });

    it('T-E14 AC-001-2 필수 4개를 모두 비우면 fields 4개를 한 번에', async () => {
      const res = await asA().post('/api/rounds').send({});
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [
        { field: 'playedOn', code: 'REQUIRED' },
        { field: 'slot', code: 'REQUIRED' },
        { field: 'golfClubId', code: 'REQUIRED' },
        { field: 'caddyFee', code: 'REQUIRED' },
      ]);
    });

    it.each([
      // AC-001-3 캐디피
      [{ caddyFee: 0 }, 'caddyFee', 'OUT_OF_RANGE'],
      [{ caddyFee: -1 }, 'caddyFee', 'OUT_OF_RANGE'],
      [{ caddyFee: 1_000_001 }, 'caddyFee', 'OUT_OF_RANGE'],
      [{ caddyFee: 1.5 }, 'caddyFee', 'INVALID_TYPE'],
      [{ caddyFee: '150000' }, 'caddyFee', 'INVALID_TYPE'],
      [{ caddyFee: null }, 'caddyFee', 'REQUIRED'],
      // AC-002-3 오버피
      [{ overFee: -1 }, 'overFee', 'OUT_OF_RANGE'],
      [{ overFee: 1.5 }, 'overFee', 'INVALID_TYPE'],
      [{ overFee: 1_000_001 }, 'overFee', 'OUT_OF_RANGE'],
      [{ overFee: null }, 'overFee', 'INVALID_TYPE'],
      // AC-008-10 나인추가 횟수 (최대 2회)
      [{ slot: 1, nineExtCount: 3 }, 'nineExtCount', 'OUT_OF_RANGE'],
      [{ slot: 1, nineExtCount: -1 }, 'nineExtCount', 'OUT_OF_RANGE'],
      [{ slot: 1, nineExtCount: '1' }, 'nineExtCount', 'INVALID_TYPE'],
      [{ slot: 1, nineExtCount: 1, nineExtFee: -1 }, 'nineExtFee', 'OUT_OF_RANGE'],
      [{ slot: 1, nineExtCount: 1, nineExtFee: 1_000_001 }, 'nineExtFee', 'OUT_OF_RANGE'],
      // 부·날짜·골프장 형식
      [{ slot: 0 }, 'slot', 'OUT_OF_RANGE'],
      [{ slot: 4 }, 'slot', 'OUT_OF_RANGE'],
      [{ slot: '1' }, 'slot', 'INVALID_TYPE'],
      [{ playedOn: '2026-02-30' }, 'playedOn', 'INVALID_FORMAT'],
      [{ playedOn: '2026-12-3' }, 'playedOn', 'INVALID_FORMAT'],
      [{ playedOn: '2026-12-03T00:00:00Z' }, 'playedOn', 'INVALID_FORMAT'],
      [{ playedOn: '1999-12-31' }, 'playedOn', 'OUT_OF_RANGE'],
      [{ playedOn: '2100-01-01' }, 'playedOn', 'OUT_OF_RANGE'],
      [{ playedOn: 20261203 }, 'playedOn', 'INVALID_TYPE'],
      [{ golfClubId: 0 }, 'golfClubId', 'OUT_OF_RANGE'],
      [{ golfClubId: 2_147_483_648 }, 'golfClubId', 'OUT_OF_RANGE'],
      [{ golfClubId: '1' }, 'golfClubId', 'INVALID_TYPE'],
    ])('T-E13 %j → 400 %s %s, 저장 안 됨', async (patch, field, code) => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), ...patch });
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [{ field, code }]);
      expect(await roundCount()).toBe(0);
    });

    it('AC-008-10 나인추가 3회 → "최대 2회" 안내', async () => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), slot: 1, nineExtCount: 3 });
      expect(res.body.error.fields[0].message).toBe('나인추가는 최대 2회까지 기록할 수 있습니다.');
    });

    it('경계값: 캐디피 1원·1,000,000원, 오버피 1,000,000원은 저장된다 (NFR-005)', async () => {
      await createRound(asA, { ...minimal(), slot: 1, caddyFee: 1 });
      await createRound(asA, { ...minimal(), slot: 2, caddyFee: 1_000_000, overFee: 1_000_000 });
    });

    it.each(['userId', 'income', 'roundHalfUnits', 'id'])(
      'T-E05 본문에 %s → 400 UNKNOWN_FIELD (NFR-003)',
      async (field) => {
        const res = await asA()
          .post('/api/rounds')
          .send({ ...minimal(), [field]: b.userId });
        expect(res.status).toBe(400);
        expectApiError(res, 'VALIDATION_FAILED', [{ field, code: 'UNKNOWN_FIELD' }]);
        expect(await roundCount()).toBe(0);
      },
    );

    it('T-E10 Origin이 다르면 403, 저장되지 않는다', async () => {
      const res = await asA()
        .post('/api/rounds')
        .set('Origin', 'https://evil.example')
        .send(minimal());
      expect(res.status).toBe(403);
      expectApiError(res, 'FORBIDDEN_ORIGIN');
      expect(await roundCount()).toBe(0);
    });
  });

  describe('T-E15 나인추가 규칙 (FR-008)', () => {
    it('AC-008-1·9 금액을 생략하면 ⌊캐디피 ÷ 2⌋ × 횟수 (155,555 → 77,777)', async () => {
      const one = await createRound(asA, { ...minimal(), slot: 1, nineExtCount: 1 });
      expect(one.nineExtFee).toBe(80000);
      const odd = await createRound(asA, {
        ...minimal(),
        playedOn: '2026-12-06',
        slot: 1,
        caddyFee: 155555,
        nineExtCount: 1,
      });
      expect(odd).toMatchObject({ nineExtFee: 77777, income: 155555 + 77777 });
    });

    it('AC-008-3 2회 → 160,000원, 반 라운드 4(2.0라운드)', async () => {
      const r = await createRound(asA, { ...minimal(), slot: 1, nineExtCount: 2 });
      expect(r).toMatchObject({ nineExtFee: 160000, roundHalfUnits: 4, income: 320000 });
    });

    it('AC-008-4 직접 고친 금액 70,000원이 그대로 저장된다', async () => {
      const r = await createRound(asA, {
        ...minimal(),
        slot: 1,
        nineExtCount: 1,
        nineExtFee: 70000,
      });
      expect(r.nineExtFee).toBe(70000);
    });

    it('AC-008-6·7 2부 + 나인추가 1회 → 422 NINE_EXT_SLOT1_ONLY (fields: slot)', async () => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), slot: 2, nineExtCount: 1 });
      expect(res.status).toBe(422);
      expectApiError(res, 'NINE_EXT_SLOT1_ONLY', [{ field: 'slot', code: 'NINE_EXT_SLOT1_ONLY' }]);
      expect(res.body.error.message).toBe('나인추가는 1부에만 기록할 수 있습니다.');
      expect(await roundCount()).toBe(0);
    });

    it('AC-008-7 나인추가 있는 1부를 { slot: 2 }로 PATCH → 422, 그대로', async () => {
      const r = await createRound(asA, { ...minimal(), slot: 1, nineExtCount: 1 });
      const before = await roundRow(r.id);
      const res = await asA().patch(`/api/rounds/${r.id}`).send({ slot: 2 });
      expect(res.status).toBe(422);
      expectApiError(res, 'NINE_EXT_SLOT1_ONLY', [{ field: 'slot', code: 'NINE_EXT_SLOT1_ONLY' }]);
      expect(await roundRow(r.id)).toEqual(before);
      // 나인추가를 지우면서 옮기면 된다
      const ok = await asA().patch(`/api/rounds/${r.id}`).send({ slot: 2, nineExtCount: 0 });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ slot: 2, nineExtCount: 0, nineExtFee: 0 });
    });

    it('AC-008-8 횟수 0인데 금액 → 422 NINE_EXT_FEE_WITHOUT_COUNT, 금액 0은 허용', async () => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), nineExtFee: 5000 });
      expect(res.status).toBe(422);
      expectApiError(res, 'NINE_EXT_FEE_WITHOUT_COUNT', [
        { field: 'nineExtFee', code: 'NINE_EXT_FEE_WITHOUT_COUNT' },
      ]);
      await createRound(asA, { ...minimal(), nineExtCount: 0, nineExtFee: 0 });
    });

    it('횟수 ≥ 1인데 금액 0 → 400 (DB CHECK와 같은 규칙)', async () => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), slot: 1, nineExtCount: 1, nineExtFee: 0 });
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [{ field: 'nineExtFee', code: 'OUT_OF_RANGE' }]);
    });

    it('캐디피 1원 + 나인추가 1회, 금액 생략 → 기본 금액 0원이라 400 (금액을 직접 보내야 함)', async () => {
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), slot: 1, caddyFee: 1, nineExtCount: 1 });
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', [{ field: 'nineExtFee', code: 'OUT_OF_RANGE' }]);
    });
  });

  describe('T-E16 중복 (같은 날짜·부)', () => {
    it('AC-005-3 같은 날짜·부로 또 등록 → 409 "이미 1부 기록이 있습니다."', async () => {
      await createRound(asA, { ...minimal(), slot: 1 });
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), slot: 1, caddyFee: 150000 });
      expect(res.status).toBe(409);
      expectApiError(res, 'DUPLICATE_ROUND', [{ field: 'slot', code: 'DUPLICATE_ROUND' }]);
      expect(res.body.error.message).toBe('이미 1부 기록이 있습니다.');
      expect(await roundCount()).toBe(1);
    });

    it('다른 부·다른 날짜·다른 사용자는 같은 날짜·부여도 된다', async () => {
      await createRound(asA, { ...minimal(), slot: 1 });
      await createRound(asA, { ...minimal(), slot: 2 });
      await createRound(asA, { ...minimal(), slot: 3 });
      await createRound(asA, { ...minimal(), playedOn: '2026-12-06', slot: 1 });
      const bClub = await createClub(asB, '가나 CC');
      await createRound(asB, { ...minimal(), golfClubId: bClub, slot: 1 });
    });

    it('AC-003-2 D4로 다른 라운드와 겹치게 바꾸면 409, 그대로', async () => {
      await createRound(asA, { ...minimal(), slot: 1 });
      const second = await createRound(asA, { ...minimal(), slot: 2 });
      const before = await roundRow(second.id);
      const res = await asA().patch(`/api/rounds/${second.id}`).send({ slot: 1 });
      expect(res.status).toBe(409);
      expectApiError(res, 'DUPLICATE_ROUND', [{ field: 'slot', code: 'DUPLICATE_ROUND' }]);
      expect(res.body.error.message).toBe('이미 1부 기록이 있습니다.');
      expect(await roundRow(second.id)).toEqual(before);
      // 자기 자신의 날짜·부 그대로는 허용
      expect((await asA().patch(`/api/rounds/${second.id}`).send({ slot: 2 })).status).toBe(200);
    });

    it('동시에 같은 날짜·부 요청 5개 → 하나만 201, 나머지 409', async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          asA()
            .post('/api/rounds')
            .send({ ...minimal(), slot: 3, caddyFee: 100000 + i }),
        ),
      );
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409, 409, 409, 409]);
      for (const r of results.filter((x) => x.status === 409))
        expectApiError(r, 'DUPLICATE_ROUND', [{ field: 'slot', code: 'DUPLICATE_ROUND' }]);
      expect(await roundCount()).toBe(1);
    });
  });

  describe('골프장 확인 (AC-N003-1, AC-004-4)', () => {
    it('T-E04 B가 A의 golfClubId로 D3 → 404 GOLF_CLUB_NOT_FOUND, 없는 ID와 응답이 같다', async () => {
      const others = await asB()
        .post('/api/rounds')
        .send({ ...minimal(), golfClubId: club });
      const missing = await asB()
        .post('/api/rounds')
        .send({ ...minimal(), golfClubId: 999999 });
      expect(others.status).toBe(404);
      expectApiError(others, 'GOLF_CLUB_NOT_FOUND');
      const strip = (body: { error: Record<string, unknown> }) => ({
        ...body,
        error: { ...body.error, requestId: undefined },
      });
      expect(strip(others.body)).toEqual(strip(missing.body));
      expect(await roundCount()).toBe(0);
    });

    it('T-E04 B가 자기 라운드의 골프장을 A의 것으로 D4 → 404, 그대로', async () => {
      const bClub = await createClub(asB, '다라 GC');
      const r = await createRound(asB, { ...minimal(), golfClubId: bClub });
      const before = await roundRow(r.id);
      const res = await asB().patch(`/api/rounds/${r.id}`).send({ golfClubId: club });
      expect(res.status).toBe(404);
      expectApiError(res, 'GOLF_CLUB_NOT_FOUND');
      expect(await roundRow(r.id)).toEqual(before);
    });

    it('AC-004-4 숨긴 골프장으로 등록 → 422 GOLF_CLUB_HIDDEN (fields: golfClubId)', async () => {
      await createRound(asA, minimal());
      await hideClub(club);
      const res = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), playedOn: '2026-12-06' });
      expect(res.status).toBe(422);
      expectApiError(res, 'GOLF_CLUB_HIDDEN', [{ field: 'golfClubId', code: 'GOLF_CLUB_HIDDEN' }]);
    });

    it('AC-004-4 숨긴 골프장의 라운드는 골프장을 바꾸지 않는 한 수정 가능, 숨긴 골프장으로 변경은 422', async () => {
      const r = await createRound(asA, minimal());
      await hideClub(club);
      const fee = await asA().patch(`/api/rounds/${r.id}`).send({ overFee: 10000 });
      expect(fee.status).toBe(200);
      expect(fee.body.golfClub).toEqual({ id: club, name: '가나 CC', hidden: true });
      const same = await asA().patch(`/api/rounds/${r.id}`).send({ golfClubId: club });
      expect(same.status).toBe(200);

      const other = await createClub(asA, '다라 GC');
      const moved = await asA().patch(`/api/rounds/${r.id}`).send({ golfClubId: other });
      expect(moved.body.golfClub).toEqual({ id: other, name: '다라 GC', hidden: false });
      const back = await asA().patch(`/api/rounds/${r.id}`).send({ golfClubId: club });
      expect(back.status).toBe(422);
      expectApiError(back, 'GOLF_CLUB_HIDDEN', [{ field: 'golfClubId', code: 'GOLF_CLUB_HIDDEN' }]);
    });

    it('검증 순서 400 → 404 → 422 → 409 (api-spec §8)', async () => {
      await createRound(asA, { ...minimal(), slot: 2 });
      // 400이 404보다 먼저
      const r400 = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), golfClubId: 999999, caddyFee: 0 });
      expect(r400.status).toBe(400);
      // 404가 422보다 먼저
      const r404 = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), golfClubId: 999999, nineExtCount: 1 });
      expect(r404.status).toBe(404);
      // 422가 409보다 먼저 (같은 날짜·2부가 이미 있음)
      const r422 = await asA()
        .post('/api/rounds')
        .send({ ...minimal(), nineExtCount: 1 });
      expect(r422.status).toBe(422);
    });
  });

  describe('D1 라운드 목록', () => {
    it('month: 그 달만, 날짜 → 부 순 (AC-005-5), 미래 포함, 이웃 달 제외', async () => {
      await createRound(asA, { ...minimal(), playedOn: '2026-12-31', slot: 1 });
      await createRound(asA, { ...minimal(), playedOn: '2026-12-03', slot: 2 });
      await createRound(asA, { ...minimal(), playedOn: '2026-12-03', slot: 1 });
      await createRound(asA, { ...minimal(), playedOn: '2026-12-01', slot: 3 });
      await createRound(asA, { ...minimal(), playedOn: '2026-11-30', slot: 1 });
      await createRound(asA, { ...minimal(), playedOn: '2027-01-01', slot: 1 });

      const res = await asA().get('/api/rounds?month=2026-12');
      expect(res.status).toBe(200);
      expect(
        res.body.items.map((r: { playedOn: string; slot: number }) => `${r.playedOn}/${r.slot}`),
      ).toEqual(['2026-12-01/3', '2026-12-03/1', '2026-12-03/2', '2026-12-31/1']);
    });

    it('date: 그날만 (AC-010-3), 응답 모양은 D3과 같다', async () => {
      const created = await createRound(asA, { ...minimal(), playedOn: '2026-12-03', slot: 1 });
      await createRound(asA, { ...minimal(), playedOn: '2026-12-04', slot: 1 });
      const res = await asA().get('/api/rounds?date=2026-12-03');
      expect(res.body).toEqual({ items: [created] });
      expect((await asA().get('/api/rounds?date=2026-12-02')).body).toEqual({ items: [] });
    });

    it('2월·12월 경계 (윤년, 연도 넘김)', async () => {
      await createRound(asA, { ...minimal(), playedOn: '2024-02-29' });
      await createRound(asA, { ...minimal(), playedOn: '2024-03-01' });
      expect((await asA().get('/api/rounds?month=2024-02')).body.items).toHaveLength(1);
      expect((await asA().get('/api/rounds?date=2024-02-29')).body.items).toHaveLength(1);
    });

    it.each([
      ['', undefined],
      ['?month=2026-12&date=2026-12-03', undefined],
      ['?month=2026-13', [{ field: 'month', code: 'INVALID_FORMAT' }]],
      ['?month=2026-1', [{ field: 'month', code: 'INVALID_FORMAT' }]],
      ['?month=1999-12', [{ field: 'month', code: 'OUT_OF_RANGE' }]],
      ['?date=2026-02-30', [{ field: 'date', code: 'INVALID_FORMAT' }]],
      ['?month=2026-12&month=2026-11', [{ field: 'month', code: 'INVALID_TYPE' }]],
      ['?month=2026-12&userId=1', [{ field: 'userId', code: 'UNKNOWN_FIELD' }]],
    ])('쿼리 %s → 400', async (query, fields) => {
      const res = await asA().get(`/api/rounds${query}`);
      expect(res.status).toBe(400);
      expectApiError(res, 'VALIDATION_FAILED', fields);
    });

    it('AC-004-4 숨긴 골프장의 지난 라운드도 이름이 그대로 (hidden: true)', async () => {
      await createRound(asA, minimal());
      await hideClub(club);
      const res = await asA().get('/api/rounds?month=2026-12');
      expect(res.body.items[0].golfClub).toEqual({ id: club, name: '가나 CC', hidden: true });
    });

    it('T-E06 AC-N003-2 B의 목록에 A의 라운드·금액·골프장 이름이 없다', async () => {
      const aRound = await createRound(asA, { ...minimal(), caddyFee: 123456 });
      const bClub = await createClub(asB, '다라 GC');
      const bRound = await createRound(asB, { ...minimal(), golfClubId: bClub, caddyFee: 150000 });

      const res = await asB().get('/api/rounds?month=2026-12');
      expect(res.body.items.map((r: { id: number }) => r.id)).toEqual([bRound.id]);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('가나 CC');
      expect(text).not.toContain('123456');
      expect(text).not.toContain(`"id":${aRound.id},`);
      expect((await asB().get('/api/rounds?date=2026-12-05')).body.items).toHaveLength(1);
      expect(
        (await asA().get('/api/rounds?month=2026-12')).body.items.map((r: { id: number }) => r.id),
      ).toEqual([aRound.id]);
    });

    it('T-E18 AC-007-1·2·3 골프장 기본 캐디피를 바꿔도 D1의 지난 라운드 금액은 그대로', async () => {
      const r = await createRound(asA, { ...minimal(), slot: 1, nineExtCount: 1 });
      const res = await asA().patch(`/api/golf-clubs/${club}`).send({ defaultCaddyFee: 200000 });
      expect(res.status).toBe(200);
      const list = await asA().get('/api/rounds?month=2026-12');
      expect(list.body.items[0]).toMatchObject({
        id: r.id,
        caddyFee: 160000,
        nineExtFee: 80000,
        income: 240000,
      });
    });
  });

  describe('D2 라운드 1건', () => {
    it('내 라운드 → 200, D3 응답과 같다', async () => {
      const created = await createRound(asA, {
        ...minimal(),
        slot: 1,
        nineExtCount: 1,
        overFee: 20000,
      });
      const res = await asA().get(`/api/rounds/${created.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(created);
    });

    it.each(['abc', '0', '01', '99999999999'])(
      '경로 :id가 양의 정수가 아님(%s) → 400',
      async (id) => {
        const res = await asA().get(`/api/rounds/${id}`);
        expect(res.status).toBe(400);
        expectApiError(res, 'VALIDATION_FAILED', [{ field: 'id', code: 'INVALID_FORMAT' }]);
      },
    );
  });

  describe('D4 라운드 수정', () => {
    it('AC-003-1 캐디피·나인추가 금액 변경 → 수입 다시 계산, updatedAt 갱신 (api-spec 예시)', async () => {
      const r = await createRound(asA, {
        ...minimal(),
        playedOn: '2026-12-03',
        slot: 1,
        nineExtCount: 1,
        overFee: 20000,
      });
      const res = await asA()
        .patch(`/api/rounds/${r.id}`)
        .send({ caddyFee: 150000, nineExtFee: 75000 });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        ...r,
        caddyFee: 150000,
        nineExtFee: 75000,
        income: 245000,
        updatedAt: expect.stringMatching(/Z$/),
      });
      expect(Date.parse(res.body.updatedAt)).toBeGreaterThanOrEqual(
        Date.parse(r.updatedAt as string),
      );
      expect(await roundRow(r.id)).toMatchObject({ caddy_fee: 150000, nine_ext_fee: 75000 });
    });

    it('AC-008-5 금액을 생략하고 캐디피만 바꾸면 기본 금액으로 다시 계산, 안 바꾸면 고친 금액 유지', async () => {
      const r = await createRound(asA, {
        ...minimal(),
        slot: 1,
        nineExtCount: 1,
        nineExtFee: 70000,
      });
      const keep = await asA().patch(`/api/rounds/${r.id}`).send({ overFee: 5000 });
      expect(keep.body.nineExtFee).toBe(70000);
      const recalc = await asA().patch(`/api/rounds/${r.id}`).send({ caddyFee: 150000 });
      expect(recalc.body.nineExtFee).toBe(75000);
    });

    it('날짜 변경 (AC-003-1)', async () => {
      const r = await createRound(asA, minimal());
      const res = await asA().patch(`/api/rounds/${r.id}`).send({ playedOn: '2027-01-02' });
      expect(res.body.playedOn).toBe('2027-01-02');
      expect((await asA().get('/api/rounds?month=2026-12')).body.items).toEqual([]);
    });

    it('빈 본문·null·모르는 필드 → 400, 그대로', async () => {
      const r = await createRound(asA, minimal());
      const before = await roundRow(r.id);
      const empty = await asA().patch(`/api/rounds/${r.id}`).send({});
      expect(empty.status).toBe(400);
      expectApiError(empty, 'VALIDATION_FAILED');
      const nulls = await asA()
        .patch(`/api/rounds/${r.id}`)
        .send({ caddyFee: null, overFee: null });
      expect(nulls.status).toBe(400);
      expectApiError(nulls, 'VALIDATION_FAILED', [
        { field: 'caddyFee', code: 'INVALID_TYPE' },
        { field: 'overFee', code: 'INVALID_TYPE' },
      ]);
      const unknown = await asA().patch(`/api/rounds/${r.id}`).send({ userId: b.userId });
      expectApiError(unknown, 'VALIDATION_FAILED', [{ field: 'userId', code: 'UNKNOWN_FIELD' }]); // T-E05
      expect(await roundRow(r.id)).toEqual(before);
    });

    it('없는 라운드 → 404 ROUND_NOT_FOUND', async () => {
      const res = await asA().patch('/api/rounds/999999').send({ caddyFee: 1 });
      expect(res.status).toBe(404);
      expectApiError(res, 'ROUND_NOT_FOUND');
    });
  });

  describe('D5 라운드 삭제', () => {
    it('AC-003-3·4 204 → 목록·조회에서 사라지고, 다시 지우면 404', async () => {
      const r = await createRound(asA, minimal());
      const res = await asA().delete(`/api/rounds/${r.id}`);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect((await asA().get('/api/rounds?month=2026-12')).body.items).toEqual([]);
      expect((await asA().get(`/api/rounds/${r.id}`)).status).toBe(404);
      const again = await asA().delete(`/api/rounds/${r.id}`);
      expect(again.status).toBe(404);
      expectApiError(again, 'ROUND_NOT_FOUND');
    });

    it('라운드를 모두 지운 골프장은 C4에서 완전히 삭제된다 (AC-004-6)', async () => {
      const r = await createRound(asA, minimal());
      await asA().delete(`/api/rounds/${r.id}`);
      expect((await asA().delete(`/api/golf-clubs/${club}`)).body.result).toBe('deleted');
    });
  });
});
