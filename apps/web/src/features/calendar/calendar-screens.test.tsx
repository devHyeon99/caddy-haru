import type { GolfClub, MonthlyStatsResponse, Round, RoundSlot } from '@caddy-haru/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetWakeForTest } from '../../shared/api/server-wake';
import { formatDateLabel, todayInSeoul } from '../../shared/lib/date';
import { apiError, healthOk, installFakeApi, json, type FakeRequest } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { formatMonthTitle } from './calendar';

// SCR-03 달력·SCR-03d 날짜 시트 컴포넌트 테스트 — ui-design §4.8, api-spec E1·D1 (FR-010)
// T-W13. 집계 자체(합계·평균·격리)는 API E2E(T-E19·T-E06)가 검증한다.

const ME = { id: 1, createdAt: '2026-11-28T00:00:00.000Z' };
const T = '2026-11-29T00:00:00.000Z';
const MONTH = '2026-12';

function makeClub(id: number, name: string, fee: number, isDefault = false): GolfClub {
  return { id, name, defaultCaddyFee: fee, isDefault, createdAt: T, updatedAt: T };
}

let nextId = 300;
function makeRound(playedOn: string, slot: RoundSlot, over: Partial<Round> = {}): Round {
  const r = {
    id: nextId++,
    playedOn,
    slot,
    golfClub: { id: 12, name: '가나 CC', hidden: false },
    caddyFee: 160000,
    nineExtCount: 0,
    nineExtFee: 0,
    overFee: 0,
    createdAt: T,
    updatedAt: T,
    ...over,
  };
  return {
    ...r,
    income: r.caddyFee + r.nineExtFee + r.overFee,
    roundHalfUnits: 2 + r.nineExtCount,
  };
}

/** E1 응답을 라운드 목록에서 계산 (api-spec §9 모양) */
function monthlyStats(month: string, rounds: Round[]): MonthlyStatsResponse {
  const mine = rounds.filter((r) => r.playedOn.startsWith(month));
  const sum = (f: (r: Round) => number, list = mine) => list.reduce((a, r) => a + f(r), 0);
  const dates = [...new Set(mine.map((r) => r.playedOn))].sort();
  const income = sum((r) => r.income);
  const half = sum((r) => r.roundHalfUnits);
  return {
    month,
    summary: {
      incomeTotal: income,
      caddyFeeTotal: sum((r) => r.caddyFee),
      nineExtFeeTotal: sum((r) => r.nineExtFee),
      overFeeTotal: sum((r) => r.overFee),
      roundCount: mine.length,
      roundHalfUnits: half,
      nineExtCountTotal: sum((r) => r.nineExtCount),
      averageIncomePerRound: half ? Math.round((income * 2) / half) : null,
    },
    days: dates.map((date) => {
      const day = mine.filter((r) => r.playedOn === date);
      return {
        date,
        roundCount: day.length,
        roundHalfUnits: sum((r) => r.roundHalfUnits, day),
        incomeTotal: sum((r) => r.income, day),
      };
    }),
  };
}

describe('달력 (SCR-03)·날짜 시트 (SCR-03d)', () => {
  let rounds: Round[];
  let failStats: Response | null;
  let noClubs: boolean;
  let api: ReturnType<typeof installFakeApi>;
  const statsCalls = () => api.paths().filter((p) => p.startsWith('GET /api/stats/monthly'));
  const monthCalls = () => api.paths().filter((p) => p.startsWith('GET /api/rounds?month='));

  function handle(req: FakeRequest): Response {
    const url = new URL(req.path, 'http://x');
    if (url.pathname === '/api/health') return healthOk();
    if (url.pathname === '/api/auth/me') return json(200, ME);
    if (url.pathname === '/api/golf-clubs')
      return json(200, { items: noClubs ? [] : [makeClub(12, '가나 CC', 160000, true)] });
    if (url.pathname === '/api/stats/monthly') {
      if (failStats) {
        const res = failStats;
        failStats = null;
        return res;
      }
      return json(200, monthlyStats(url.searchParams.get('month')!, rounds));
    }
    if (url.pathname === '/api/rounds') {
      const month = url.searchParams.get('month');
      const date = url.searchParams.get('date');
      const items = rounds
        .filter((r) => (month ? r.playedOn.startsWith(month) : r.playedOn === date))
        .sort((a, b) => a.playedOn.localeCompare(b.playedOn) || a.slot - b.slot);
      return json(200, { items });
    }
    const idMatch = /^\/api\/rounds\/(\d+)$/.exec(url.pathname);
    if (idMatch) {
      const found = rounds.find((r) => r.id === Number(idMatch[1]));
      if (!found) return apiError(404, 'ROUND_NOT_FOUND');
      return json(200, found);
    }
    return apiError(404, 'NOT_FOUND');
  }

  beforeEach(() => {
    resetWakeForTest();
    nextId = 300;
    failStats = null;
    noClubs = false;
    rounds = [
      // AC-010-5·AC-011-5 예시: 12/3 1부 + 나인추가 1회 + 오버피, 12/5 2부
      makeRound('2026-12-03', 1, { nineExtCount: 1, nineExtFee: 80000, overFee: 20000 }),
      makeRound('2026-12-05', 2),
    ];
    api = installFakeApi(handle);
  });

  const dayButton = (date: string) =>
    screen.getByRole('button', { name: (name) => name.startsWith(`${formatDateLabel(date)},`) });

  async function openCalendar(path = `/?month=${MONTH}`, entries: string[] = []) {
    const app = renderApp([...entries, path]);
    await screen.findByText(/^합계 /);
    return app;
  }

  describe('달력', () => {
    it('AC-010-1 처음 열면 이번 달, E1·D1(month)를 동시에 부른다', async () => {
      const thisMonth = todayInSeoul().slice(0, 7);
      renderApp(['/']);
      expect(
        await screen.findByRole('button', {
          name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동`,
        }),
      ).toBeTruthy();
      await waitFor(() => {
        expect(statsCalls()).toEqual([`GET /api/stats/monthly?month=${thisMonth}`]);
        expect(monthCalls()).toEqual([`GET /api/rounds?month=${thisMonth}`]);
      });
      // 오늘 칸 표시
      expect(dayButton(todayInSeoul()).getAttribute('aria-current')).toBe('date');
    });

    it('AC-010-1·5 기록 있는 날 칸에 환산 라운드 수·만 원 축약, 월 합계는 정확한 금액', async () => {
      await openCalendar();
      const dec3 = dayButton('2026-12-03');
      expect(dec3.getAttribute('aria-label')).toBe('12월 3일 (목), 1.5라운드, 260,000원');
      expect(within(dec3).getByText('1.5')).toBeTruthy();
      expect(within(dec3).getByText('26만')).toBeTruthy();
      expect(within(dayButton('2026-12-05')).getByText('16만')).toBeTruthy();
      expect(dayButton('2026-12-04').getAttribute('aria-label')).toBe('12월 4일 (금), 기록 없음');
      expect(screen.getByText('합계 420,000원 · 2.5라운드')).toBeTruthy();
    });

    it('AC-010-2 [◀]·[▶]로 달을 바꾸면 그 달의 E1·D1, 주소 갱신(replace), 제목 누르면 이번 달', async () => {
      rounds.push(makeRound('2027-01-10', 1, { caddyFee: 150000 }));
      const { router } = await openCalendar(`/?month=${MONTH}`, ['/settings']);
      fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
      expect(await screen.findByText('합계 150,000원 · 1라운드')).toBeTruthy();
      expect(router.state.location.search).toBe('?month=2027-01');
      expect(statsCalls()).toContain('GET /api/stats/monthly?month=2027-01');
      expect(monthCalls()).toContain('GET /api/rounds?month=2027-01');
      expect(within(dayButton('2027-01-10')).getByText('15만')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: '이전 달' }));
      expect(await screen.findByText('합계 420,000원 · 2.5라운드')).toBeTruthy();
      // replace — 뒤로 가기가 달마다 쌓이지 않는다
      await act(() => router.navigate(-1));
      expect(router.state.location.pathname).toBe('/settings');

      const thisMonth = todayInSeoul().slice(0, 7);
      renderApp([`/?month=2030-05`]);
      fireEvent.click(await screen.findByRole('button', { name: '2030년 5월, 이번 달로 이동' }));
      expect(
        await screen.findByRole('button', {
          name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동`,
        }),
      ).toBeTruthy();
    });

    it('좌우로 밀면 이전·다음 달 (세로로 민 것은 무시)', async () => {
      const { router } = await openCalendar();
      const grid = screen.getByRole('table', { name: '2026년 12월 달력' });
      fireEvent.touchStart(grid, { touches: [{ clientX: 200, clientY: 100 }] });
      fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 210, clientY: 300 }] });
      expect(router.state.location.search).toBe(`?month=${MONTH}`);
      fireEvent.touchStart(grid, { touches: [{ clientX: 300, clientY: 100 }] });
      fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 100, clientY: 110 }] });
      await waitFor(() => expect(router.state.location.search).toBe('?month=2027-01'));
      fireEvent.touchStart(grid, { touches: [{ clientX: 100, clientY: 100 }] });
      fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 300, clientY: 100 }] });
      await waitFor(() => expect(router.state.location.search).toBe(`?month=${MONTH}`));
    });

    it('T-U06 잘못된 month는 이번 달로, 2000-01·2099-12에서는 더 못 간다', async () => {
      renderApp(['/?month=2026-13']);
      const thisMonth = todayInSeoul().slice(0, 7);
      await screen.findByRole('button', { name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동` });
      renderApp(['/?month=2000-01']);
      await screen.findByRole('button', { name: '2000년 1월, 이번 달로 이동' });
      expect(
        screen.getAllByRole('button', { name: '이전 달' }).at(-1)!.hasAttribute('disabled'),
      ).toBe(true);
    });

    it('AC-010-4 라운드 없는 날 → 그 날짜로 SCR-02 (그날 기록은 달 목록으로 미리 채움)', async () => {
      const { router, queryClient } = await openCalendar();
      fireEvent.click(dayButton('2026-12-04'));
      await waitFor(() => expect(router.state.location.pathname).toBe('/rounds/new'));
      expect(router.state.location.search).toBe('?date=2026-12-04');
      expect(queryClient.getQueryData(['rounds', { date: '2026-12-04' }])).toEqual([]);
      expect(await screen.findByRole('radio', { name: '1부' })).toBeTruthy();
    });

    it('미래 날짜도 기록이 있으면 같은 방식으로 표시 (AC-011-4)', async () => {
      rounds.push(makeRound('2026-12-31', 3, { caddyFee: 100000 }));
      renderApp([`/?month=${MONTH}`]);
      await screen.findByText('합계 520,000원 · 3.5라운드');
      expect(within(dayButton('2026-12-31')).getByText('10만')).toBeTruthy();
    });

    it('E1 500 → "불러오지 못했어요" + 오류 번호, [다시 시도] → 다시 부른다', async () => {
      failStats = apiError(500, 'INTERNAL_ERROR');
      renderApp([`/?month=${MONTH}`]);
      const banner = await screen.findByRole('alert');
      expect(banner.textContent).toContain('불러오지 못했어요.');
      expect(banner.textContent).toContain('오류 번호 req-test');
      // E1을 받기 전에는 날짜를 누를 수 없다(기록 있는 날인지 모르므로)
      expect(dayButton('2026-12-03').hasAttribute('disabled')).toBe(true);
      fireEvent.click(within(banner).getByRole('button', { name: '다시 시도' }));
      expect(await screen.findByText('합계 420,000원 · 2.5라운드')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('달력이 홈: 하단 탭 3개(달력·통계·설정), 달력 탭이 현재 화면', async () => {
      await openCalendar();
      const nav = screen.getByRole('navigation', { name: '주요 화면' });
      expect(
        within(nav)
          .getAllByRole('link')
          .map((a) => a.textContent),
      ).toEqual(['달력', '통계', '설정']);
      expect(within(nav).getByRole('link', { name: '달력' }).getAttribute('aria-current')).toBe(
        'page',
      );
    });

    it('예전 /calendar 주소는 쿼리를 그대로 두고 홈으로', async () => {
      const { router } = renderApp([`/calendar?month=${MONTH}&date=2026-12-05`]);
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(router.state.location.search).toBe(`?month=${MONTH}&date=2026-12-05`);
      expect(await screen.findByRole('dialog', { name: '12월 5일 (토)' })).toBeTruthy();
    });

    it('AC-N001-3 [＋ 라운드 추가]는 늘 있고 날짜 = 오늘(다른 달을 보고 있어도), C1·D1(오늘) 미리 불러옴', async () => {
      await openCalendar(`/?month=2030-05`);
      expect(screen.getByRole('link', { name: '＋ 라운드 추가' }).getAttribute('href')).toBe(
        `/rounds/new?date=${todayInSeoul()}`,
      );
      await waitFor(() => {
        expect(api.paths()).toContain('GET /api/golf-clubs');
        expect(api.paths()).toContain(`GET /api/rounds?date=${todayInSeoul()}`);
      });
    });

    it('AC-001-5 골프장이 없으면 달력 위에 등록 안내', async () => {
      noClubs = true;
      await openCalendar();
      expect(await screen.findByText('먼저 근무하는 골프장을 등록해 주세요')).toBeTruthy();
      expect(screen.getByRole('link', { name: '골프장 등록' }).getAttribute('href')).toBe(
        '/settings/golf-clubs/new',
      );
    });
  });

  describe('날짜 시트', () => {
    async function openSheet(date: string) {
      const app = await openCalendar(`/?month=${MONTH}`, ['/settings']);
      fireEvent.click(dayButton(date));
      const sheet = await screen.findByRole('dialog', { name: formatDateLabel(date) });
      return { ...app, sheet };
    }

    it('AC-010-3·AC-005-5 기록 있는 날 → 시트: 그날 합계, 부 순서, 부·골프장·캐디피·나인추가·오버피·합계', async () => {
      rounds.push(
        makeRound('2026-12-03', 3, {
          golfClub: { id: 9, name: '마바 CC', hidden: true },
          caddyFee: 150000,
        }),
      );
      const { router, sheet } = await openSheet('2026-12-03');
      expect(router.state.location.search).toBe(`?month=${MONTH}&date=2026-12-03`);
      expect(within(sheet).getByText('2.5라운드 · 410,000원')).toBeTruthy();
      const rows = within(sheet).getAllByRole('link', { name: /부/ });
      expect(rows.map((r) => r.textContent)).toEqual([
        '1부가나 CC260,000원캐디피 160,000 · 나인추가 1회 80,000 · 오버피 20,000›',
        // AC-004-4: 숨긴 골프장도 이름 그대로
        '3부마바 CC (숨김)150,000원캐디피 150,000›',
      ]);
      expect(rows[0]!.getAttribute('href')).toBe(`/rounds/${rounds[0]!.id}`);
      const add = within(sheet).getByRole('link', { name: '＋ 이 날 라운드 추가' });
      expect(add.getAttribute('href')).toBe('/rounds/new?date=2026-12-03');
    });

    it('T-W10 뒤로 가기 = 시트 닫기(주소의 date 제거), [✕]·Esc도 같다', async () => {
      const { router } = await openSheet('2026-12-03');
      await act(() => router.navigate(-1));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.search).toBe(`?month=${MONTH}`);

      fireEvent.click(dayButton('2026-12-03'));
      const sheet = await screen.findByRole('dialog');
      fireEvent.click(within(sheet).getByRole('button', { name: '닫기' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.search).toBe(`?month=${MONTH}`);
      // 닫기 = 뒤로 → 기록이 쌓이지 않는다
      await act(() => router.navigate(-1));
      expect(router.state.location.pathname).toBe('/settings');
    });

    it('Esc로 닫기', async () => {
      const { router, sheet } = await openSheet('2026-12-05');
      fireEvent.keyDown(sheet, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.search).toBe(`?month=${MONTH}`);
    });

    it('주소로 바로 시트를 열면 닫을 때 replace (앱 밖으로 나가지 않는다)', async () => {
      const { router } = await openCalendar(`/?month=${MONTH}&date=2026-12-05`);
      const sheet = await screen.findByRole('dialog', { name: '12월 5일 (토)' });
      fireEvent.click(within(sheet).getByRole('button', { name: '닫기' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.search).toBe(`?month=${MONTH}`);
      expect(router.state.historyAction).toBe('REPLACE');
    });

    it('그 달이 아닌 date는 시트를 열지 않는다', async () => {
      await openCalendar(`/?month=${MONTH}&date=2027-01-03`);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('AC-010-3 행을 누르면 SCR-02e, 뒤로 가면 시트가 다시 열린 달력', async () => {
      const { router, sheet } = await openSheet('2026-12-03');
      fireEvent.click(within(sheet).getAllByRole('link', { name: /1부/ })[0]!);
      expect(await screen.findByRole('heading', { name: '라운드 수정' })).toBeTruthy();
      await act(() => router.navigate(-1));
      expect(await screen.findByRole('dialog', { name: '12월 3일 (목)' })).toBeTruthy();
    });

    it('[＋ 이 날 라운드 추가] → 그 날짜로 SCR-02, 다음 빈 부가 골라짐 (AC-005-2)', async () => {
      const { router, sheet } = await openSheet('2026-12-05');
      fireEvent.click(within(sheet).getByRole('link', { name: '＋ 이 날 라운드 추가' }));
      await waitFor(() => expect(router.state.location.search).toBe('?date=2026-12-05'));
      const slot1 = await screen.findByRole('radio', { name: '1부' });
      expect(slot1.getAttribute('aria-checked')).toBe('true');
      expect(screen.getByRole('radio', { name: '2부 (기록 있음)' })).toBeTruthy();
    });

    it('AC-005-4 1·2·3부가 모두 있으면 추가 버튼 비활성 + 안내', async () => {
      rounds.push(makeRound('2026-12-05', 1), makeRound('2026-12-05', 3));
      const { sheet } = await openSheet('2026-12-05');
      const add = within(sheet).getByRole('button', { name: '＋ 이 날 라운드 추가' });
      expect(add.hasAttribute('disabled')).toBe(true);
      expect(within(sheet).getByText('1·2·3부가 모두 기록돼 있어요')).toBeTruthy();
    });

    it('기록이 모두 지워진 날(삭제 뒤 돌아옴)은 "기록이 없어요" + 추가 버튼', async () => {
      rounds = rounds.filter((r) => r.playedOn !== '2026-12-05');
      renderApp([`/?month=${MONTH}&date=2026-12-05`]);
      const sheet = await screen.findByRole('dialog', { name: '12월 5일 (토)' });
      expect(await within(sheet).findByText('기록이 없어요')).toBeTruthy();
      expect(within(sheet).getByRole('link', { name: '＋ 이 날 라운드 추가' })).toBeTruthy();
    });
  });
});
