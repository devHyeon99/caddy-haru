import type { GolfClub, Round, RoundSlot, UpdateRoundRequest } from '@caddy-haru/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetWakeForTest } from '../../shared/api/server-wake';
import { formatDateLabel } from '../../shared/lib/date';
import { apiError, healthOk, installFakeApi, json, type FakeRequest } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

// SCR-02e 라운드 수정·DLG-01 삭제 컴포넌트 테스트 — ui-design §4.6·§4.7, api-spec §8 D2·D4·D5 (FR-003)
// T-W12. 서버 자체 규칙(합친 결과 검증·격리)은 API E2E(T-E02·03·07·16)가 검증한다.

const ME = { id: 1, createdAt: '2026-11-28T00:00:00.000Z' };
const T = '2026-11-29T00:00:00.000Z';
const DAY = '2026-12-03';

function makeClub(id: number, name: string, fee: number, isDefault = false): GolfClub {
  return { id, name, defaultCaddyFee: fee, isDefault, createdAt: T, updatedAt: T };
}

function makeRound(over: Partial<Round> = {}): Round {
  const r: Round = {
    id: 301,
    playedOn: DAY,
    slot: 1,
    golfClub: { id: 12, name: '가나 CC', hidden: false },
    caddyFee: 160000,
    nineExtCount: 1,
    nineExtFee: 80000,
    overFee: 20000,
    income: 0,
    roundHalfUnits: 0,
    createdAt: T,
    updatedAt: T,
    ...over,
  };
  return withDerived(r);
}

function withDerived(r: Round): Round {
  return {
    ...r,
    income: r.caddyFee + r.nineExtFee + r.overFee,
    roundHalfUnits: 2 + r.nineExtCount,
  };
}

describe('라운드 수정 화면 (SCR-02e)·삭제 확인 창 (DLG-01)', () => {
  let clubs: GolfClub[];
  let rounds: Round[];
  let failNext: Response | null;
  let api: ReturnType<typeof installFakeApi>;
  const patches = () => api.calls.filter((c) => c.method === 'PATCH');
  const deletes = () => api.calls.filter((c) => c.method === 'DELETE');

  function handleRounds(req: FakeRequest): Response {
    const url = new URL(req.path, 'http://x');
    const id = Number(url.pathname.split('/')[3]);
    if (req.method === 'GET' && url.pathname === '/api/rounds') {
      const date = url.searchParams.get('date');
      const month = url.searchParams.get('month');
      return json(200, {
        items: rounds.filter((r) => (month ? r.playedOn.startsWith(month) : r.playedOn === date)),
      });
    }
    if (failNext && req.method !== 'GET') {
      const res = failNext;
      failNext = null;
      return res;
    }
    const found = rounds.find((r) => r.id === id);
    if (!found) return apiError(404, 'ROUND_NOT_FOUND', '라운드를 찾을 수 없습니다.');
    if (req.method === 'GET') return json(200, found);
    if (req.method === 'DELETE') {
      rounds = rounds.filter((r) => r.id !== id);
      return new Response(null, { status: 204 });
    }
    // PATCH — 화면 테스트용으로 합치기만 (나인추가 기본 금액 계산은 API 몫)
    const body = req.body as UpdateRoundRequest;
    const merged = { ...found, ...body } as Round & { golfClubId?: number };
    const slot = (body.slot ?? found.slot) as RoundSlot;
    const playedOn = body.playedOn ?? found.playedOn;
    if (rounds.some((r) => r.id !== id && r.playedOn === playedOn && r.slot === slot)) {
      return json(409, {
        error: {
          code: 'DUPLICATE_ROUND',
          message: `이미 ${slot}부 기록이 있습니다.`,
          fields: [{ field: 'slot', code: 'DUPLICATE_ROUND', message: '' }],
          requestId: 'req-409',
        },
      });
    }
    if (body.golfClubId !== undefined) {
      const club = clubs.find((c) => c.id === body.golfClubId)!;
      merged.golfClub = { id: club.id, name: club.name, hidden: false };
    }
    delete merged.golfClubId;
    if (merged.nineExtCount === 0) merged.nineExtFee = 0;
    const updated = withDerived({ ...merged, updatedAt: '2026-12-04T00:00:00.000Z' });
    rounds = rounds.map((r) => (r.id === id ? updated : r));
    return json(200, updated);
  }

  /** E1 — 달력(홈) 칸에 필요한 `days`만 계산 (집계 자체는 API E2E T-E19) */
  function monthlyStats(req: FakeRequest): Response {
    const month = new URL(req.path, 'http://x').searchParams.get('month')!;
    const mine = rounds.filter((r) => r.playedOn.startsWith(month));
    const dates = [...new Set(mine.map((r) => r.playedOn))].sort();
    const days = dates.map((date) => {
      const day = mine.filter((r) => r.playedOn === date);
      return {
        date,
        roundCount: day.length,
        roundHalfUnits: day.reduce((a, r) => a + r.roundHalfUnits, 0),
        incomeTotal: day.reduce((a, r) => a + r.income, 0),
      };
    });
    const incomeTotal = mine.reduce((a, r) => a + r.income, 0);
    const roundHalfUnits = mine.reduce((a, r) => a + r.roundHalfUnits, 0);
    return json(200, {
      month,
      summary: {
        incomeTotal,
        caddyFeeTotal: 0,
        nineExtFeeTotal: 0,
        overFeeTotal: 0,
        roundCount: mine.length,
        roundHalfUnits,
        nineExtCountTotal: 0,
        averageIncomePerRound: null,
      },
      days,
    });
  }

  /** 달력(홈)에서 그날 칸 → 시트 → 행으로 수정 화면에 들어간다 (ui-design §4.4·§4.8) */
  const openFromCalendar = async (date: string) => {
    const app = renderApp([`/?month=${date.slice(0, 7)}`]);
    fireEvent.click(
      await screen.findByRole('button', {
        name: (n) => n.startsWith(`${formatDateLabel(date)},`) && !n.endsWith('기록 없음'),
      }),
    );
    const sheet = await screen.findByRole('dialog', { name: formatDateLabel(date) });
    fireEvent.click(within(sheet).getByRole('link', { name: /1부\s*가나 CC/ }));
    await screen.findByRole('radio', { name: /1부/ });
    return app;
  };

  beforeEach(() => {
    resetWakeForTest();
    clubs = [makeClub(12, '가나 CC', 160000, true), makeClub(15, '다라 GC', 150000)];
    rounds = [makeRound()];
    failNext = null;
    api = installFakeApi((req) => {
      if (req.path === '/api/health') return healthOk();
      if (req.path === '/api/auth/me') return json(200, ME);
      if (req.path === '/api/golf-clubs' && req.method === 'GET')
        return json(200, { items: clubs });
      if (req.path.startsWith('/api/rounds')) return handleRounds(req);
      if (req.path.startsWith('/api/stats/monthly')) return monthlyStats(req);
      return apiError(404, 'NOT_FOUND');
    });
  });

  /** 홈 → 수정 화면 순서로 들어간다(뒤로 가기 대상이 있게) */
  const openEdit = async (id = 301) => {
    const app = renderApp(['/', `/rounds/${id}`]);
    await screen.findByRole('heading', { name: '라운드 수정' });
    await screen.findByRole('radio', { name: /1부/ });
    return app;
  };
  const slotButton = (n: number) =>
    within(screen.getByRole('radiogroup', { name: '부' })).getByRole('radio', {
      name: new RegExp(`^${n}부`),
    });
  const amount = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
  const clubSelect = () => screen.getByLabelText('골프장') as HTMLSelectElement;
  const bottomSave = () => screen.getAllByRole('button', { name: '저장' }).at(-1)!;
  const openDeleteDialog = async () => {
    fireEvent.click(screen.getByRole('button', { name: '라운드 삭제' }));
    return screen.findByRole('dialog', { name: '라운드를 삭제할까요?' });
  };

  describe('처음 값 (ui-design §4.6)', () => {
    it('FR-007 D2 값 그대로 — 캐디피를 골프장 기본값으로 바꾸지 않음', async () => {
      clubs = [makeClub(12, '가나 CC', 170000, true), makeClub(15, '다라 GC', 150000)];
      await openEdit();
      expect(slotButton(1).getAttribute('aria-checked')).toBe('true');
      expect(clubSelect().value).toBe('12');
      expect(amount(/^캐디피/).value).toBe('160,000'); // 기본 170,000이 아니라 저장값
      expect(amount(/^오버피/).value).toBe('20,000');
      expect(amount(/^나인추가 금액/).value).toBe('80,000');
      expect(screen.getByText('260,000원')).toBeTruthy(); // 이 라운드 수입
      expect(screen.queryByText('✎ 직접 입력함')).toBeNull();
    });

    it('AC-008-5 저장된 나인추가 금액이 자동 금액과 다르면 "직접 입력함"으로 연다', async () => {
      rounds = [makeRound({ nineExtFee: 70000 })];
      await openEdit();
      expect(screen.getByText('✎ 직접 입력함')).toBeTruthy();
      fireEvent.change(amount(/^캐디피/), { target: { value: '170000' } });
      expect(amount(/^나인추가 금액/).value).toBe('70,000');
    });

    it('이 라운드의 부는 고를 수 있고, 다른 기록이 있는 부만 비활성', async () => {
      rounds = [makeRound(), makeRound({ id: 302, slot: 2, nineExtCount: 0, nineExtFee: 0 })];
      await openEdit();
      await waitFor(() => expect(slotButton(2)).toHaveProperty('disabled', true));
      expect(slotButton(1)).toHaveProperty('disabled', false);
      expect(slotButton(2).getAttribute('aria-label')).toBe('2부 (기록 있음)');
      expect(slotButton(3)).toHaveProperty('disabled', false);
    });

    it('AC-004-4 숨긴 골프장 라운드 → "(숨김)"으로 선택돼 있고, 다른 골프장으로 바꾸면 다시 고를 수 없다', async () => {
      rounds = [makeRound({ golfClub: { id: 9, name: '마바 CC', hidden: true } })];
      await openEdit();
      expect(clubSelect().value).toBe('9');
      expect(screen.getByRole('option', { name: '마바 CC (숨김)' })).toBeTruthy();
      fireEvent.change(clubSelect(), { target: { value: '15' } });
      expect(amount(/^캐디피/).value).toBe('150,000'); // AC-006-2
      expect(screen.queryByRole('option', { name: '마바 CC (숨김)' })).toBeNull();
    });

    it('AC-N003-1 없거나 남의 라운드(D2 404) → "라운드를 찾을 수 없어요" + [달력으로]', async () => {
      renderApp(['/', '/rounds/999']);
      expect(await screen.findByRole('heading', { name: '라운드를 찾을 수 없어요' })).toBeTruthy();
      expect(screen.getByRole('link', { name: '달력으로' }).getAttribute('href')).toBe('/');
    });

    it('잘못된 :id는 요청 없이 "찾을 수 없어요"', async () => {
      renderApp(['/', '/rounds/abc']);
      await screen.findByRole('heading', { name: '라운드를 찾을 수 없어요' });
      expect(api.calls.some((c) => c.path.startsWith('/api/rounds/'))).toBe(false);
    });
  });

  describe('저장 (D4)', () => {
    it('AC-003-1 캐디피를 바꿔 저장 → 바뀐 필드만 D4, 이전 화면(달력 시트) + 토스트 "수정했어요", 시트 금액 갱신', async () => {
      const { router } = await openFromCalendar(DAY);
      fireEvent.change(amount(/^캐디피/), { target: { value: '150000' } });
      fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0]!); // 상단 [저장]
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(patches().map((c) => [c.path, c.body])).toEqual([
        ['/api/rounds/301', { caddyFee: 150000, nineExtFee: 75000 }],
      ]);
      expect(screen.getByRole('status').textContent).toContain('수정했어요');
      expect(router.state.location.search).toBe(`?month=2026-12&date=${DAY}`);
      // 245,000 = 150,000 + 75,000 + 20,000
      expect(await screen.findByRole('link', { name: /1부\s*가나 CC\s*245,000원/ })).toBeTruthy();
    });

    it('바꾼 것이 없으면 D4를 보내지 않고 돌아간다', async () => {
      const { router } = await openEdit();
      fireEvent.click(bottomSave());
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(patches()).toHaveLength(0);
    });

    it('AC-003-2 날짜·부를 바꿔 다른 기록과 겹침 → 409 "이미 2부 기록이 있습니다." 부 칸 아래, 화면 유지', async () => {
      rounds = [
        makeRound({ slot: 2, nineExtCount: 0, nineExtFee: 0 }),
        makeRound({ id: 302, playedOn: '2026-12-04', slot: 2, nineExtCount: 0, nineExtFee: 0 }),
      ];
      const { router } = await openEdit();
      fireEvent.change(screen.getByLabelText('날짜'), { target: { value: '2026-12-04' } });
      await waitFor(() => expect(slotButton(2).getAttribute('aria-label')).toBe('2부'));
      // 고른 부(2부)는 그대로 — 그날 2부가 있어도 몰래 바꾸지 않는다
      expect(slotButton(2).getAttribute('aria-checked')).toBe('true');
      fireEvent.click(bottomSave());
      expect(await screen.findByText('이미 2부 기록이 있습니다.')).toBeTruthy();
      expect(patches()[0]!.body).toEqual({ playedOn: '2026-12-04' });
      expect(router.state.location.pathname).toBe('/rounds/301');
      // 다른 부를 고르면 저장된다
      fireEvent.click(slotButton(3));
      fireEvent.click(bottomSave());
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(patches()[1]!.body).toEqual({ playedOn: '2026-12-04', slot: 3 });
    });

    it('AC-008-7 나인추가 있는 1부를 2부로 → 부 칸 오류, D4 안 보냄', async () => {
      await openEdit();
      fireEvent.click(slotButton(2));
      expect(screen.getByText(/나인추가는 1부에만 기록할 수 있습니다/)).toBeTruthy();
      fireEvent.click(bottomSave());
      expect(patches()).toHaveLength(0);
    });

    it('D4 404 ROUND_NOT_FOUND(다른 기기에서 삭제) → "라운드를 찾을 수 없어요"', async () => {
      await openEdit();
      fireEvent.change(amount(/^오버피/), { target: { value: '0' } });
      rounds = [];
      fireEvent.click(bottomSave());
      expect(await screen.findByRole('heading', { name: '라운드를 찾을 수 없어요' })).toBeTruthy();
    });

    it('500 → 배너 + 오류 번호, 입력값 유지', async () => {
      await openEdit();
      fireEvent.change(amount(/^오버피/), { target: { value: '30000' } });
      failNext = apiError(500, 'INTERNAL');
      fireEvent.click(bottomSave());
      expect(await screen.findByText('저장하지 못했어요. 다시 저장해 주세요.')).toBeTruthy();
      expect(screen.getByText('오류 번호 req-test')).toBeTruthy();
      expect(amount(/^오버피/).value).toBe('30,000');
    });

    it('고친 뒤 뒤로 가기 → "버릴까요?" [버리기] → 나감, D4 없음', async () => {
      const { router } = await openEdit();
      fireEvent.change(amount(/^오버피/), { target: { value: '0' } });
      await act(() => router.navigate(-1));
      const dialog = await screen.findByRole('dialog', { name: '입력한 내용을 버릴까요?' });
      expect(within(dialog).getByText('고친 내용은 저장되지 않아요.')).toBeTruthy();
      fireEvent.click(within(dialog).getByRole('button', { name: '버리기' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(patches()).toHaveLength(0);
    });
  });

  describe('삭제 (DLG-01, AC-003-3·4)', () => {
    it('AC-003-3 [라운드 삭제] → 확인 창(요약·되돌릴 수 없음), 처음 포커스 [취소], [취소] → 아무것도 안 바뀜', async () => {
      const { router } = await openEdit();
      const dialog = await openDeleteDialog();
      expect(within(dialog).getByText('12월 3일 (목) 1부 · 가나 CC')).toBeTruthy();
      expect(within(dialog).getByText('260,000원')).toBeTruthy();
      expect(within(dialog).getByText('삭제하면 되돌릴 수 없어요.')).toBeTruthy();
      expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: '취소' }));
      fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(deletes()).toHaveLength(0);
      expect(router.state.location.pathname).toBe('/rounds/301');
      expect(rounds).toHaveLength(1);
    });

    it('T-W10 뒤로 가기·Esc = 취소 (D5 안 보냄, 수정 화면 그대로)', async () => {
      const { router } = await openEdit();
      await openDeleteDialog();
      await act(() => router.navigate(-1)); // 기기 뒤로 가기
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.pathname).toBe('/rounds/301');
      expect(screen.getByRole('heading', { name: '라운드 수정' })).toBeTruthy();

      const dialog = await openDeleteDialog();
      fireEvent.keyDown(dialog, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(deletes()).toHaveLength(0);
    });

    it('고친 상태에서 [라운드 삭제]를 눌러도 "버릴까요?"가 끼어들지 않는다', async () => {
      await openEdit();
      fireEvent.change(amount(/^오버피/), { target: { value: '0' } });
      await openDeleteDialog();
      expect(screen.queryByRole('dialog', { name: '입력한 내용을 버릴까요?' })).toBeNull();
    });

    it('AC-003-3·4 [삭제] → D5 한 번, 이전 화면(달력 시트) + 토스트 "삭제했어요", 시트·칸에서 빠짐', async () => {
      const { router } = await openFromCalendar(DAY);
      const dialog = await openDeleteDialog();
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(deletes().map((c) => c.path)).toEqual(['/api/rounds/301']);
      // 지운 라운드를 다시 불러오지 않는다 (D2는 처음 한 번만)
      expect(api.paths().filter((p) => p === 'GET /api/rounds/301')).toHaveLength(1);
      expect(screen.getByRole('status').textContent).toContain('삭제했어요');
      expect(await screen.findByText('기록이 없어요')).toBeTruthy(); // 시트가 열려 있어 달력 칸은 가려짐(aria-hidden)
      // 대화상자 기록 항목까지 되돌아가 시트가 맨 앞 (뒤로 가기로 삭제한 화면에 돌아가지 않게)
      expect(router.state.location.search).toBe(`?month=2026-12&date=${DAY}`);
      expect(
        (router.state.location.state as { deleteDialog?: boolean } | null)?.deleteDialog,
      ).toBeFalsy();
    });

    it('500 → 창 안 배너 + 오류 번호, 창은 열린 채, 다시 [삭제] 가능', async () => {
      const { router } = await openEdit();
      const dialog = await openDeleteDialog();
      failNext = apiError(500, 'INTERNAL');
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      expect(
        await within(dialog).findByText('삭제하지 못했어요. 다시 시도해 주세요.'),
      ).toBeTruthy();
      expect(within(dialog).getByText('오류 번호 req-test')).toBeTruthy();
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(deletes()).toHaveLength(2);
    });

    it('D5 404(이미 삭제됨) → 창 닫고 "라운드를 찾을 수 없어요"', async () => {
      await openEdit();
      const dialog = await openDeleteDialog();
      rounds = [];
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      expect(await screen.findByRole('heading', { name: '라운드를 찾을 수 없어요' })).toBeTruthy();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
