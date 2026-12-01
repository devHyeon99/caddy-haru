import type { GolfClub, MonthlyStatsResponse, Round, RoundSlot } from '@caddy-haru/shared';
import type { Page, Request } from '@playwright/test';

// 화면 E2E용 가짜 API — api-spec의 응답 모양만 흉내 낸다(서버 규칙은 API E2E가 검증)

const T = '2026-11-29T00:00:00.000Z';

export interface FakeState {
  clubs: GolfClub[];
  rounds: Round[];
  /** 다음 D3에 돌려줄 오류 응답 */
  failNextPost: { status: number; body: unknown } | null;
  posts: unknown[];
  /** D4 본문 (SCR-02e) */
  patches: unknown[];
  /** D5 주소 (DLG-01) */
  deletes: string[];
  /** false면 B4 401 → 로그인 화면 (SCR-06) */
  loggedIn: boolean;
  /** A1 `/api/health` 상태 코드 — 503이면 서버가 잠든 상태 (SCR-00 깨우기) */
  healthStatus: number;
}

export function makeClub(id: number, name: string, fee: number, isDefault = false): GolfClub {
  return { id, name, defaultCaddyFee: fee, isDefault, createdAt: T, updatedAt: T };
}

export function makeRound(slot: RoundSlot, playedOn: string): Round {
  return {
    id: 900 + slot,
    playedOn,
    slot,
    golfClub: { id: 12, name: '가나 CC', hidden: false },
    caddyFee: 160000,
    nineExtCount: 0,
    nineExtFee: 0,
    overFee: 0,
    income: 160000,
    roundHalfUnits: 2,
    createdAt: T,
    updatedAt: T,
  };
}

const json = (status: number, body: unknown) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

export async function installFakeApi(
  page: Page,
  init: Partial<FakeState> = {},
): Promise<FakeState> {
  const state: FakeState = {
    clubs: [
      makeClub(12, '가나 CC', 160000, true),
      makeClub(15, '다라 컨트리클럽 이름이 아주 긴 골프장', 150000),
    ],
    rounds: [],
    failNextPost: null,
    posts: [],
    patches: [],
    deletes: [],
    loggedIn: true,
    healthStatus: 200,
    ...init,
  };
  let nextId = 300;
  // 주소가 /api/로 시작하는 요청만 (`**/api/**`는 Vite의 /src/shared/api/*.ts 모듈까지 잡는다)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req: Request = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      if (path === '/api/health')
        return route.fulfill(
          state.healthStatus === 200
            ? json(200, { status: 'ok', version: 'e2e', uptimeSec: 1 })
            : { status: state.healthStatus, contentType: 'text/plain', body: 'waking' },
        );
      if (path === '/api/auth/me')
        return route.fulfill(
          state.loggedIn
            ? json(200, { id: 1, createdAt: T })
            : json(401, {
                error: { code: 'UNAUTHENTICATED', message: '로그인 필요', requestId: 'e2e' },
              }),
        );
      if (path === '/api/golf-clubs' && req.method() === 'GET')
        return route.fulfill(json(200, { items: state.clubs }));
      if (path === '/api/rounds' && req.method() === 'GET') {
        const date = url.searchParams.get('date');
        const month = url.searchParams.get('month');
        const items = state.rounds
          .filter((r) => (month ? r.playedOn.startsWith(month) : r.playedOn === date))
          .sort((x, y) => x.playedOn.localeCompare(y.playedOn) || x.slot - y.slot);
        return route.fulfill(json(200, { items }));
      }
      // E1 월 통계 (달력 SCR-03) — 화면 확인용 합계만
      if (path === '/api/stats/monthly') {
        const month = url.searchParams.get('month')!;
        return route.fulfill(json(200, monthlyStats(month, state.rounds)));
      }
      if (path === '/api/rounds' && req.method() === 'POST') {
        const body = req.postDataJSON() as {
          playedOn: string;
          slot: RoundSlot;
          golfClubId: number;
          caddyFee: number;
          overFee: number;
          nineExtCount: number;
          nineExtFee?: number;
        };
        state.posts.push(body);
        if (state.failNextPost) {
          const fail = state.failNextPost;
          state.failNextPost = null;
          return route.fulfill(json(fail.status, fail.body));
        }
        const club = state.clubs.find((c) => c.id === body.golfClubId)!;
        const nineExtFee = body.nineExtFee ?? 0;
        const saved: Round = {
          id: nextId++,
          playedOn: body.playedOn,
          slot: body.slot,
          golfClub: { id: club.id, name: club.name, hidden: false },
          caddyFee: body.caddyFee,
          nineExtCount: body.nineExtCount,
          nineExtFee,
          overFee: body.overFee,
          income: body.caddyFee + nineExtFee + body.overFee,
          roundHalfUnits: 2 + body.nineExtCount,
          createdAt: T,
          updatedAt: T,
        };
        state.rounds.push(saved);
        return route.fulfill(json(201, saved));
      }
      // D2·D4·D5 /api/rounds/:id (SCR-02e·DLG-01) — 화면 확인용으로 합치기만
      const idMatch = /^\/api\/rounds\/(\d+)$/.exec(path);
      if (idMatch) {
        const id = Number(idMatch[1]);
        const found = state.rounds.find((r) => r.id === id);
        if (!found) {
          return route.fulfill(
            json(404, {
              error: { code: 'ROUND_NOT_FOUND', message: '없음', requestId: 'e2e' },
            }),
          );
        }
        if (req.method() === 'GET') return route.fulfill(json(200, found));
        if (req.method() === 'DELETE') {
          state.deletes.push(path);
          state.rounds = state.rounds.filter((r) => r.id !== id);
          return route.fulfill({ status: 204 });
        }
        if (req.method() === 'PATCH') {
          const body = req.postDataJSON() as Partial<Round>;
          state.patches.push(body);
          const merged: Round = { ...found, ...body };
          merged.income = merged.caddyFee + merged.nineExtFee + merged.overFee;
          state.rounds = state.rounds.map((r) => (r.id === id ? merged : r));
          return route.fulfill(json(200, merged));
        }
      }
      return route.fulfill(
        json(404, { error: { code: 'NOT_FOUND', message: '없음', requestId: 'e2e' } }),
      );
    },
  );
  return state;
}

function monthlyStats(month: string, all: Round[]): MonthlyStatsResponse {
  const rounds = all.filter((r) => r.playedOn.startsWith(month));
  const sum = (f: (r: Round) => number, list = rounds) => list.reduce((a, r) => a + f(r), 0);
  const income = sum((r) => r.income);
  const half = sum((r) => r.roundHalfUnits);
  return {
    month,
    summary: {
      incomeTotal: income,
      caddyFeeTotal: sum((r) => r.caddyFee),
      nineExtFeeTotal: sum((r) => r.nineExtFee),
      overFeeTotal: sum((r) => r.overFee),
      roundCount: rounds.length,
      roundHalfUnits: half,
      nineExtCountTotal: sum((r) => r.nineExtCount),
      averageIncomePerRound: half ? Math.round((income * 2) / half) : null,
    },
    days: [...new Set(rounds.map((r) => r.playedOn))].sort().map((date) => {
      const day = rounds.filter((r) => r.playedOn === date);
      return {
        date,
        roundCount: day.length,
        roundHalfUnits: sum((r) => r.roundHalfUnits, day),
        incomeTotal: sum((r) => r.income, day),
      };
    }),
  };
}
