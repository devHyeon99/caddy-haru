import type { GolfClub, Round, RoundSlot } from '@caddy-haru/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetWakeForTest } from '../../shared/api/server-wake';
import { todayInSeoul } from '../../shared/lib/date';
import { apiError, healthOk, installFakeApi, json, type FakeRequest } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';

// SCR-02 라운드 추가 컴포넌트 테스트 — ui-design §4.5, api-spec §8 (FR-001·002·005·006·008)
// T-W06(오류 표시)·T-W07(자동 채움). 서버 자체 규칙은 API E2E(T-E13~16)가 검증한다.

const ME = { id: 1, createdAt: '2026-11-28T00:00:00.000Z' };
const T = '2026-11-29T00:00:00.000Z';
const DAY = '2026-12-03';

function makeClub(id: number, name: string, fee: number, isDefault = false): GolfClub {
  return { id, name, defaultCaddyFee: fee, isDefault, createdAt: T, updatedAt: T };
}

describe('라운드 추가 화면 (SCR-02)', () => {
  let clubs: GolfClub[];
  let rounds: Round[];
  let nextId: number;
  let failNext: Response | null;
  let api: ReturnType<typeof installFakeApi>;
  const posts = () => api.calls.filter((c) => c.method === 'POST' && c.path === '/api/rounds');
  const dayGets = (date: string) =>
    api.calls.filter((c) => c.method === 'GET' && c.path === `/api/rounds?date=${date}`);

  function handleRounds(req: FakeRequest): Response {
    if (req.method === 'GET') {
      const date = new URL(req.path, 'http://x').searchParams.get('date');
      return json(200, { items: rounds.filter((r) => r.playedOn === date) });
    }
    if (failNext) {
      const res = failNext;
      failNext = null;
      return res;
    }
    const body = req.body as {
      playedOn: string;
      slot: RoundSlot;
      golfClubId: number;
      caddyFee: number;
      overFee: number;
      nineExtCount: number;
      nineExtFee?: number;
    };
    if (rounds.some((r) => r.playedOn === body.playedOn && r.slot === body.slot)) {
      return json(409, {
        error: {
          code: 'DUPLICATE_ROUND',
          message: `이미 ${body.slot}부 기록이 있습니다.`,
          fields: [{ field: 'slot', code: 'DUPLICATE_ROUND', message: '' }],
          requestId: 'req-409',
        },
      });
    }
    const club = clubs.find((c) => c.id === body.golfClubId)!;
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
    rounds.push(saved);
    return json(201, saved);
  }

  beforeEach(() => {
    resetWakeForTest();
    clubs = [makeClub(12, '가나 CC', 160000, true), makeClub(15, '다라 GC', 150000)];
    rounds = [];
    nextId = 300;
    failNext = null;
    api = installFakeApi((req) => {
      if (req.path === '/api/health') return healthOk();
      if (req.path === '/api/auth/me') return json(200, ME);
      if (req.path === '/api/golf-clubs' && req.method === 'GET')
        return json(200, { items: clubs });
      if (req.path === '/api/golf-clubs' && req.method === 'POST') {
        const body = req.body as { name: string; defaultCaddyFee: number; isDefault: boolean };
        const created = makeClub(50, body.name, body.defaultCaddyFee, body.isDefault);
        clubs.push(created);
        return json(201, created);
      }
      if (req.path.startsWith('/api/rounds')) return handleRounds(req);
      return apiError(404, 'NOT_FOUND');
    });
  });

  const existing = (slot: RoundSlot, playedOn = DAY): Round => ({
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
  });

  /** 홈 → 라운드 추가(날짜 지정) 순서로 들어간다(뒤로 가기 대상이 있게) */
  const openForm = async (date = DAY) => {
    const app = renderApp(['/', `/rounds/new?date=${date}`]);
    await screen.findByRole('heading', { name: '라운드 추가' });
    await screen.findByRole('radio', { name: /1부/ });
    return app;
  };
  const slotButton = (n: number) =>
    within(screen.getByRole('radiogroup', { name: '부' })).getByRole('radio', {
      name: new RegExp(`^${n}부`),
    });
  const nineButton = (label: string) =>
    within(screen.getByRole('radiogroup', { name: /나인추가/ })).getByRole('radio', {
      name: label,
    });
  const amount = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
  const bottomSave = () => screen.getAllByRole('button', { name: '저장' }).at(-1)!;

  describe('T-W07 자동 채움', () => {
    it('AC-005-1·AC-004-3·AC-006-1 그날 기록 없음 → 1부, 기본 골프장, 그 기본 캐디피, 오버피 0', async () => {
      await openForm();
      expect(slotButton(1).getAttribute('aria-checked')).toBe('true');
      expect((screen.getByLabelText('골프장') as HTMLSelectElement).value).toBe('12');
      expect(amount(/^캐디피/).value).toBe('160,000');
      expect(amount(/^오버피/).value).toBe('0');
      expect(screen.getByText('12월 3일 (목)')).toBeTruthy();
      expect(screen.getByText('160,000원')).toBeTruthy(); // 이 라운드 수입
    });

    it('AC-005-2 1부가 있으면 2부, 1부는 회색·눌리지 않음', async () => {
      rounds = [existing(1)];
      await openForm();
      expect(slotButton(2).getAttribute('aria-checked')).toBe('true');
      expect(slotButton(1)).toHaveProperty('disabled', true);
      expect(slotButton(1).getAttribute('aria-label')).toBe('1부 (기록 있음)');
    });

    it('AC-005-4 1·2·3부 모두 → 안내 + 저장 비활성', async () => {
      rounds = [existing(1), existing(2), existing(3)];
      renderApp(['/', `/rounds/new?date=${DAY}`]);
      expect(await screen.findByText(/1·2·3부가 모두 기록돼 있어요/)).toBeTruthy();
      for (const b of screen.getAllByRole('button', { name: '저장' }))
        expect(b).toHaveProperty('disabled', true);
    });

    it('날짜를 바꾸면 그날 D1을 불러와 부를 다시 고른다 (부를 직접 고르지 않았을 때)', async () => {
      rounds = [existing(1, '2026-12-04')];
      await openForm();
      fireEvent.change(screen.getByLabelText('날짜'), { target: { value: '2026-12-04' } });
      await waitFor(() => expect(slotButton(2).getAttribute('aria-checked')).toBe('true'));
      expect(dayGets('2026-12-04')).toHaveLength(1);
      expect(screen.getByText('12월 4일 (금)')).toBeTruthy();
    });

    it('부를 직접 골랐으면 날짜를 바꿔도 그대로', async () => {
      rounds = [existing(1, '2026-12-04')];
      await openForm();
      fireEvent.click(slotButton(3));
      fireEvent.change(screen.getByLabelText('날짜'), { target: { value: '2026-12-04' } });
      await waitFor(() => expect(dayGets('2026-12-04')).toHaveLength(1));
      expect(slotButton(3).getAttribute('aria-checked')).toBe('true');
    });

    it('AC-006-2·3 골프장을 바꾸면 캐디피가 바뀌고, 캐디피를 직접 고쳐도 골프장 기본값은 그대로', async () => {
      await openForm();
      fireEvent.change(screen.getByLabelText('골프장'), { target: { value: '15' } });
      expect(amount(/^캐디피/).value).toBe('150,000');
      fireEvent.change(amount(/^캐디피/), { target: { value: '155,000' } });
      fireEvent.click(bottomSave());
      await waitFor(() => expect(posts()).toHaveLength(1));
      expect(posts()[0]!.body).toMatchObject({ golfClubId: 15, caddyFee: 155000 });
      expect(api.calls.some((c) => c.method === 'PATCH')).toBe(false); // FR-007: C3 안 보냄
    });

    it('AC-008-1·5·9 나인추가 1회 → 절반 자동, 캐디피를 바꾸면 다시 계산', async () => {
      await openForm();
      fireEvent.click(nineButton('1회'));
      expect(amount(/^나인추가 금액/).value).toBe('80,000');
      expect(screen.getByText('자동 계산: 캐디피의 절반 × 1회')).toBeTruthy();
      expect(screen.getByText('240,000원')).toBeTruthy();
      fireEvent.change(amount(/^캐디피/), { target: { value: '155555' } });
      expect(amount(/^나인추가 금액/).value).toBe('77,777');
    });

    it('AC-008-4·5 직접 고친 금액은 캐디피를 바꿔도 유지, [자동 계산으로 되돌리기]', async () => {
      await openForm();
      fireEvent.click(nineButton('1회'));
      fireEvent.change(amount(/^나인추가 금액/), { target: { value: '70000' } });
      expect(screen.getByText('✎ 직접 입력함')).toBeTruthy();
      fireEvent.change(amount(/^캐디피/), { target: { value: '150000' } });
      expect(amount(/^나인추가 금액/).value).toBe('70,000');
      fireEvent.click(screen.getByRole('button', { name: '자동 계산으로 되돌리기' }));
      expect(amount(/^나인추가 금액/).value).toBe('75,000');
    });

    it('AC-008-6 2부에서는 [1회][2회]를 고를 수 없다', async () => {
      rounds = [existing(1)];
      await openForm();
      expect(nineButton('1회')).toHaveProperty('disabled', true);
      expect(nineButton('없음')).toHaveProperty('disabled', false);
      expect(screen.getByText('나인추가는 1부에만 기록할 수 있어요.')).toBeTruthy();
    });

    it('AC-008-7 나인추가가 있는 채로 2부로 바꾸면 부 칸에 안내, 저장 안 보냄, 횟수는 그대로', async () => {
      await openForm();
      fireEvent.click(nineButton('1회'));
      fireEvent.click(slotButton(2));
      expect(screen.getByText(/나인추가는 1부에만 기록할 수 있습니다/)).toBeTruthy();
      expect(nineButton('1회').getAttribute('aria-checked')).toBe('true');
      fireEvent.click(bottomSave());
      expect(posts()).toHaveLength(0);
      fireEvent.click(nineButton('없음'));
      expect(screen.queryByText(/나인추가는 1부에만 기록할 수 있습니다/)).toBeNull();
    });
  });

  describe('저장', () => {
    it('AC-001-1·AC-002-2 저장 → D3 본문, 이전 화면 + 토스트 [같은 날 하나 더]', async () => {
      const { router } = await openForm();
      await userEvent.click(amount(/^오버피/));
      await userEvent.keyboard('20000');
      fireEvent.click(screen.getAllByRole('button', { name: '저장' })[0]!); // 상단 [저장]
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(posts().map((c) => c.body)).toEqual([
        {
          playedOn: DAY,
          slot: 1,
          golfClubId: 12,
          caddyFee: 160000,
          overFee: 20000,
          nineExtCount: 0,
        },
      ]);
      const toast = screen.getByRole('status');
      expect(toast.textContent).toContain('저장했어요 · 12월 3일 (목) 1부');

      // [같은 날 하나 더] → 같은 날 SCR-02, 다음 빈 부(2부) (AC-005-2, UC-01 3c)
      fireEvent.click(within(toast).getByRole('link', { name: '같은 날 하나 더' }));
      await screen.findByRole('heading', { name: '라운드 추가' });
      await waitFor(() => expect(slotButton(2).getAttribute('aria-checked')).toBe('true'));
      expect(router.state.location.search).toBe(`?date=${DAY}`);
    });

    it('AC-008-4 나인추가 직접 금액이 그대로 D3에 실린다', async () => {
      await openForm();
      fireEvent.click(nineButton('1회'));
      fireEvent.change(amount(/^나인추가 금액/), { target: { value: '70000' } });
      fireEvent.click(bottomSave());
      await waitFor(() => expect(posts()).toHaveLength(1));
      expect(posts()[0]!.body).toMatchObject({ nineExtCount: 1, nineExtFee: 70000 });
    });

    it('T-W06 AC-001-2 비어 있는 칸 모두 아래에 안내하고 보내지 않는다', async () => {
      await openForm();
      fireEvent.change(screen.getByLabelText('날짜'), { target: { value: '' } });
      fireEvent.change(amount(/^캐디피/), { target: { value: '' } });
      fireEvent.click(bottomSave());
      expect(screen.getByText('날짜를 선택해 주세요.')).toBeTruthy();
      expect(screen.getByText('캐디피를 입력해 주세요.')).toBeTruthy();
      expect(document.activeElement).toBe(screen.getByLabelText('날짜')); // 첫 오류 칸
      expect(posts()).toHaveLength(0);
    });

    it('T-W06 AC-001-2 서버가 필수 4개를 fields로 주면 4칸 모두 표시', async () => {
      await openForm();
      failNext = json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: '입력값을 확인해 주세요.',
          fields: [
            { field: 'playedOn', code: 'REQUIRED', message: '날짜를 입력해 주세요.' },
            { field: 'slot', code: 'REQUIRED', message: '부를 입력해 주세요.' },
            { field: 'golfClubId', code: 'REQUIRED', message: '골프장을 입력해 주세요.' },
            { field: 'caddyFee', code: 'REQUIRED', message: '캐디피를 입력해 주세요.' },
          ],
          requestId: 'req-400',
        },
      });
      fireEvent.click(bottomSave());
      for (const text of ['날짜를', '부를', '골프장을', '캐디피를'])
        expect(await screen.findByText(`${text} 입력해 주세요.`)).toBeTruthy();
    });

    it('AC-001-3 캐디피 0 → 범위 안내, 보내지 않음', async () => {
      await openForm();
      fireEvent.change(amount(/^캐디피/), { target: { value: '0' } });
      fireEvent.click(bottomSave());
      expect(screen.getByText('캐디피는 1원 이상 1,000,000원 이하로 입력해 주세요.')).toBeTruthy();
      expect(posts()).toHaveLength(0);
    });

    it('AC-005-3 409 → 부 칸 아래 "이미 1부 기록이 있습니다." + 그날 D1 다시 불러오기', async () => {
      await openForm();
      rounds = [existing(1)]; // 다른 기기에서 먼저 저장됨
      const before = dayGets(DAY).length;
      fireEvent.click(bottomSave());
      expect(await screen.findByText('이미 1부 기록이 있습니다.')).toBeTruthy();
      await waitFor(() => expect(dayGets(DAY).length).toBe(before + 1));
      // 고른 부를 몰래 바꾸지 않는다
      expect(slotButton(1).getAttribute('aria-checked')).toBe('true');
      fireEvent.click(slotButton(2));
      expect(screen.queryByText('이미 1부 기록이 있습니다.')).toBeNull();
    });

    it('500 → 배너 + 오류 번호, 입력값 유지', async () => {
      await openForm();
      fireEvent.change(amount(/^오버피/), { target: { value: '30000' } });
      failNext = json(500, {
        error: {
          code: 'INTERNAL_ERROR',
          message: '잠시 후 다시 시도해 주세요.',
          requestId: 'req-500',
        },
      });
      fireEvent.click(bottomSave());
      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('저장하지 못했어요. 다시 저장해 주세요.');
      expect(alert.textContent).toContain('오류 번호 req-500');
      expect(amount(/^오버피/).value).toBe('30,000');
    });

    it('422 GOLF_CLUB_HIDDEN → 골프장 칸 아래 + C1 다시 불러와 선택 비움', async () => {
      await openForm();
      const c1Before = api.calls.filter((c) => c.path === '/api/golf-clubs').length;
      clubs = clubs.filter((c) => c.id !== 12); // 다른 기기에서 숨김
      failNext = json(422, {
        error: {
          code: 'GOLF_CLUB_HIDDEN',
          message: '숨긴 골프장은 선택할 수 없습니다.',
          requestId: 'r',
        },
      });
      fireEvent.click(bottomSave());
      expect(await screen.findByText('숨긴 골프장은 선택할 수 없습니다.')).toBeTruthy();
      await waitFor(() =>
        expect(api.calls.filter((c) => c.path === '/api/golf-clubs').length).toBe(c1Before + 1),
      );
      await waitFor(() =>
        expect((screen.getByLabelText('골프장') as HTMLSelectElement).value).toBe(''),
      );
    });
  });

  describe('들어오기·나가기', () => {
    it('AC-001-5 골프장이 없으면 골프장 추가로, 저장하면 그 날짜로 라운드 추가', async () => {
      clubs = [];
      const { router } = renderApp(['/', `/rounds/new?date=${DAY}`]);
      await waitFor(() => expect(router.state.location.pathname).toBe('/settings/golf-clubs/new'));
      expect(await screen.findByText(/먼저 골프장을 등록해 주세요/)).toBeTruthy();
      // 첫 골프장은 기본 골프장 켜진 채로
      expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
      fireEvent.change(screen.getByLabelText('골프장 이름'), { target: { value: '가나 CC' } });
      fireEvent.change(screen.getByLabelText('기본 캐디피'), { target: { value: '160000' } });
      fireEvent.click(screen.getAllByRole('button', { name: '저장' }).at(-1)!);
      await waitFor(() => expect(router.state.location.pathname).toBe('/rounds/new'));
      expect(router.state.location.search).toBe(`?date=${DAY}`);
      await waitFor(() => expect(amount(/^캐디피/).value).toBe('160,000'));
    });

    it('홈 [라운드 추가] → 오늘 날짜 (홈이 C1·D1을 미리 불러둠, ui-design §1.4)', async () => {
      const today = todayInSeoul();
      const { router } = renderApp(['/']);
      fireEvent.click(await screen.findByRole('link', { name: '＋ 라운드 추가' }));
      await screen.findByRole('heading', { name: '라운드 추가' });
      expect(router.state.location.search).toBe(`?date=${today}`);
      // 미리 불러둔 캐시를 쓴다 — 폼을 열 때 C1·D1을 다시 보내지 않음
      expect(api.calls.filter((c) => c.path === '/api/golf-clubs')).toHaveLength(1);
      expect(dayGets(today)).toHaveLength(1);
    });

    it('입력값을 바꾼 뒤 뒤로 가기 → "버릴까요?" [계속 입력]은 그대로, [버리기]는 나감', async () => {
      const { router } = await openForm();
      fireEvent.change(amount(/^오버피/), { target: { value: '20000' } });
      fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
      const dialog = await screen.findByRole('dialog', { name: '입력한 내용을 버릴까요?' });
      expect(document.activeElement).toBe(
        within(dialog).getByRole('button', { name: '계속 입력' }),
      );
      fireEvent.click(within(dialog).getByRole('button', { name: '계속 입력' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.pathname).toBe('/rounds/new');
      expect(amount(/^오버피/).value).toBe('20,000');

      await act(() => router.navigate(-1)); // 기기 뒤로 가기도 같은 확인 창
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: '버리기' }),
      );
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    });

    it('바꾼 것이 없으면 확인 없이 나간다', async () => {
      const { router } = await openForm();
      fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('주소로 바로 들어와 저장하면 홈으로 replace', async () => {
      const { router } = renderApp([`/rounds/new?date=${DAY}`]);
      await screen.findByRole('radio', { name: /1부/ });
      fireEvent.click(bottomSave());
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(router.state.historyAction).toBe('REPLACE');
    });

    it('잘못된 date 쿼리는 오늘로', async () => {
      renderApp(['/', '/rounds/new?date=2026-02-30']);
      await screen.findByRole('radio', { name: /1부/ });
      expect(dayGets(todayInSeoul()).length).toBeGreaterThanOrEqual(1);
    });
  });
});
