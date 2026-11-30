import type { IncomeSummary, MonthlyStatsResponse } from '@caddy-haru/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetWakeForTest } from '../../shared/api/server-wake';
import { todayInSeoul } from '../../shared/lib/date';
import { apiError, healthOk, installFakeApi, json, type FakeRequest } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { formatMonthTitle } from '../calendar/calendar';

// SCR-04 통계 컴포넌트 테스트 — ui-design §4.9, api-spec E1 (FR-011)
// T-W14. 집계 자체(합계·평균 반올림·격리)는 API E2E(T-E19·T-E06)와 T-U03이 검증한다.
// 여기서는 E1 `summary`를 화면이 빠짐없이·정확히 보여 주는지 본다.

const ME = { id: 1, createdAt: '2026-11-28T00:00:00.000Z' };

const EMPTY: IncomeSummary = {
  incomeTotal: 0,
  caddyFeeTotal: 0,
  nineExtFeeTotal: 0,
  overFeeTotal: 0,
  roundCount: 0,
  roundHalfUnits: 0,
  nineExtCountTotal: 0,
  averageIncomePerRound: null,
};

/** AC-011-1: 3건 (캐디피 150,000·150,000·160,000 / 오버피 0·20,000·30,000) */
const AC_011_1: IncomeSummary = {
  incomeTotal: 510000,
  caddyFeeTotal: 460000,
  nineExtFeeTotal: 0,
  overFeeTotal: 50000,
  roundCount: 3,
  roundHalfUnits: 6,
  nineExtCountTotal: 0,
  averageIncomePerRound: 170000,
};

/** AC-011-5: 1부 160,000 + 나인추가 1회 80,000 + 오버피 20,000, 2부 160,000 */
const AC_011_5: IncomeSummary = {
  incomeTotal: 420000,
  caddyFeeTotal: 320000,
  nineExtFeeTotal: 80000,
  overFeeTotal: 20000,
  roundCount: 2,
  roundHalfUnits: 5,
  nineExtCountTotal: 1,
  averageIncomePerRound: 168000,
};

describe('통계 (SCR-04)', () => {
  let byMonth: Record<string, IncomeSummary>;
  let failStats: Response | null;
  let api: ReturnType<typeof installFakeApi>;
  const statsCalls = () => api.paths().filter((p) => p.startsWith('GET /api/stats/monthly'));

  function handle(req: FakeRequest): Response {
    const url = new URL(req.path, 'http://x');
    if (url.pathname === '/api/health') return healthOk();
    if (url.pathname === '/api/auth/me') return json(200, ME);
    if (url.pathname === '/api/golf-clubs') return json(200, { items: [] });
    if (url.pathname === '/api/rounds') return json(200, { items: [] });
    if (url.pathname === '/api/stats/monthly') {
      if (failStats) {
        const res = failStats;
        failStats = null;
        return res;
      }
      const month = url.searchParams.get('month')!;
      const body: MonthlyStatsResponse = { month, summary: byMonth[month] ?? EMPTY, days: [] };
      return json(200, body);
    }
    return apiError(404, 'NOT_FOUND');
  }

  beforeEach(() => {
    resetWakeForTest();
    failStats = null;
    byMonth = { '2026-11': AC_011_1, '2026-12': AC_011_5 };
    api = installFakeApi(handle);
  });

  const total = () => screen.findByTestId('income-total');
  /** 정의 목록에서 항목 이름 → 값 */
  function valueOf(label: string): string {
    const dt = screen.getByText(label, { selector: 'dt' });
    return dt.parentElement!.querySelector('dd')!.textContent!;
  }

  it('처음 열면 이번 달 E1, 통계 탭이 현재 화면, 연간 탭은 아직 없음', async () => {
    const thisMonth = todayInSeoul().slice(0, 7);
    renderApp(['/stats']);
    expect(
      await screen.findByRole('button', { name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동` }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(statsCalls()).toEqual([`GET /api/stats/monthly?month=${thisMonth}`]),
    );
    const nav = screen.getByRole('navigation', { name: '주요 화면' });
    expect(within(nav).getByRole('link', { name: '통계' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.queryByText(/연간/)).toBeNull();
  });

  it('AC-011-1 총수입·캐디피·오버피·라운드 수·평균', async () => {
    renderApp(['/stats?month=2026-11']);
    expect((await total()).textContent).toBe('510,000원');
    expect(valueOf('캐디피')).toBe('460,000원');
    expect(valueOf('나인추가 (0회)')).toBe('0원');
    expect(valueOf('오버피')).toBe('50,000원');
    expect(screen.getByText('라운드 수', { selector: 'dt' }).parentElement!.textContent).toBe(
      '라운드 수33건',
    );
    expect(valueOf('라운드당 평균')).toBe('170,000원');
  });

  it('AC-011-5 나인추가 합계·횟수 따로, 라운드 수 2.5, 평균 168,000', async () => {
    renderApp(['/stats?month=2026-12']);
    expect((await total()).textContent).toBe('420,000원');
    expect(valueOf('캐디피')).toBe('320,000원');
    expect(valueOf('나인추가 (1회)')).toBe('80,000원');
    expect(valueOf('오버피')).toBe('20,000원');
    expect(valueOf('라운드 수')).toBe('2.5');
    expect(screen.getByText('2건 + 나인추가 1회')).toBeTruthy();
    expect(valueOf('라운드당 평균')).toBe('168,000원');
    expect(screen.getByText('※ 나인추가 1회 = 0.5라운드로 셉니다.')).toBeTruthy();
  });

  it('AC-011-2 라운드 없는 달 → 0원·0·평균 "-"', async () => {
    renderApp(['/stats?month=2026-10']);
    expect((await total()).textContent).toBe('0원');
    expect(valueOf('캐디피')).toBe('0원');
    expect(valueOf('나인추가 (0회)')).toBe('0원');
    expect(valueOf('오버피')).toBe('0원');
    expect(valueOf('라운드 수')).toBe('0');
    expect(valueOf('라운드당 평균')).toBe('-');
  });

  it('AC-011-3 서버가 반올림한 평균을 그대로 표시', async () => {
    // 100,001 ÷ 3 = 33,333.67 → 33,334 (반올림은 서버·shared averagePerRound, T-U03)
    byMonth['2026-09'] = {
      ...EMPTY,
      incomeTotal: 100001,
      caddyFeeTotal: 100001,
      roundCount: 3,
      roundHalfUnits: 6,
      averageIncomePerRound: 33334,
    };
    renderApp(['/stats?month=2026-09']);
    await total();
    expect(valueOf('라운드당 평균')).toBe('33,334원');
  });

  it('[◀]·[▶]로 달 이동 → 그 달 E1, 주소 replace, 제목 누르면 이번 달', async () => {
    const { router } = renderApp(['/settings', '/stats?month=2026-12']);
    expect((await total()).textContent).toBe('420,000원');
    fireEvent.click(screen.getByRole('button', { name: '이전 달' }));
    await waitFor(async () => expect((await total()).textContent).toBe('510,000원'));
    expect(router.state.location.search).toBe('?month=2026-11');
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    await waitFor(() => expect(router.state.location.search).toBe('?month=2027-01'));
    expect(statsCalls()).toContain('GET /api/stats/monthly?month=2027-01');
    // replace — 뒤로 가기가 달마다 쌓이지 않는다
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/settings');

    const thisMonth = todayInSeoul().slice(0, 7);
    renderApp(['/stats?month=2030-05']);
    fireEvent.click(await screen.findByRole('button', { name: '2030년 5월, 이번 달로 이동' }));
    expect(
      await screen.findByRole('button', { name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동` }),
    ).toBeTruthy();
  });

  it('T-U06 잘못된 month는 이번 달로, 2099-12에서는 더 못 간다', async () => {
    const thisMonth = todayInSeoul().slice(0, 7);
    renderApp(['/stats?month=2026-13']);
    await screen.findByRole('button', { name: `${formatMonthTitle(thisMonth)}, 이번 달로 이동` });
    renderApp(['/stats?month=2099-12']);
    await screen.findByRole('button', { name: '2099년 12월, 이번 달로 이동' });
    expect(
      screen.getAllByRole('button', { name: '다음 달' }).at(-1)!.hasAttribute('disabled'),
    ).toBe(true);
  });

  it('E1 500 → "불러오지 못했어요" + 오류 번호, [다시 시도] → 다시 부른다', async () => {
    failStats = apiError(500, 'INTERNAL_ERROR');
    renderApp(['/stats?month=2026-12']);
    const banner = await screen.findByRole('alert');
    expect(banner.textContent).toContain('불러오지 못했어요.');
    expect(banner.textContent).toContain('오류 번호 req-test');
    expect(screen.queryByTestId('income-total')).toBeNull();
    fireEvent.click(within(banner).getByRole('button', { name: '다시 시도' }));
    expect((await total()).textContent).toBe('420,000원');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('달력에서 고친 라운드가 통계에도 반영 — 달력과 같은 E1 캐시를 쓴다', async () => {
    const { router, queryClient } = renderApp(['/?month=2026-12']);
    await screen.findByText(/^합계 /);
    const before = statsCalls().length;
    // 저장 뒤 무효화(ui-design §1.4)를 흉내 → 통계 화면이 새 값을 다시 받는다
    byMonth['2026-12'] = { ...AC_011_5, incomeTotal: 430000, overFeeTotal: 30000 };
    await act(() => queryClient.invalidateQueries({ queryKey: ['stats'] }));
    await act(() => router.navigate('/stats?month=2026-12'));
    await waitFor(async () => expect((await total()).textContent).toBe('430,000원'));
    expect(statsCalls().length).toBeGreaterThan(before);
  });
});
