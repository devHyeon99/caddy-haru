import type { GolfClub } from '@caddy-haru/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetWakeForTest } from '../../shared/api/server-wake';
import { apiError, healthOk, installFakeApi, json, type FakeRequest } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { sortGolfClubs } from './api';

// SCR-05·SCR-05f·DLG-02 컴포넌트 테스트 — ui-design §4.7·§4.10, api-spec §7 (FR-004·006·007)
// 가짜 서버는 C1~C4를 api-spec 규칙대로 흉내 낸다(서버 자체 규칙은 API E2E T-E17이 검증)

const ME = { id: 1, createdAt: '2026-11-28T00:00:00.000Z' };
const T = '2026-11-29T00:00:00.000Z';

function makeClub(id: number, name: string, fee: number, isDefault = false): GolfClub {
  return { id, name, defaultCaddyFee: fee, isDefault, createdAt: T, updatedAt: T };
}

describe('골프장 화면 (SCR-05·05f·DLG-02)', () => {
  let clubs: GolfClub[];
  /** 라운드가 있는 골프장 ID — C4가 숨기기로 처리 */
  let withRounds: Set<number>;
  let nextId: number;
  let failNext: Response | null;
  let api: ReturnType<typeof installFakeApi>;

  const golfCalls = () => api.calls.filter((c) => c.path.startsWith('/api/golf-clubs'));
  const writes = () => golfCalls().filter((c) => c.method !== 'GET');

  function handleGolfClubs(req: FakeRequest): Response {
    if (failNext) {
      const res = failNext;
      failNext = null;
      return res;
    }
    const id = Number(req.path.split('/')[3]);
    const body = req.body as Partial<GolfClub> | undefined;
    if (req.method === 'GET') return json(200, { items: sortGolfClubs(clubs) });
    if (req.method === 'POST' || req.method === 'PATCH') {
      const name = body?.name?.trim();
      if (name && clubs.some((c) => c.name === name && c.id !== id)) {
        return json(409, {
          error: {
            code: 'DUPLICATE_GOLF_CLUB_NAME',
            message: '이미 같은 이름의 골프장이 있습니다.',
            requestId: 'req-409',
          },
        });
      }
      if (body?.isDefault) clubs = clubs.map((c) => ({ ...c, isDefault: false }));
      if (req.method === 'POST') {
        const created = makeClub(nextId++, name!, body!.defaultCaddyFee!, body!.isDefault);
        clubs.push(created);
        return json(201, created);
      }
      const target = clubs.find((c) => c.id === id);
      if (!target) return apiError(404, 'GOLF_CLUB_NOT_FOUND');
      Object.assign(target, body, name ? { name } : {});
      return json(200, target);
    }
    if (req.method === 'DELETE') {
      if (!clubs.some((c) => c.id === id)) return apiError(404, 'GOLF_CLUB_NOT_FOUND');
      clubs = clubs.filter((c) => c.id !== id);
      return json(200, { id, result: withRounds.has(id) ? 'hidden' : 'deleted' });
    }
    return apiError(404, 'NOT_FOUND');
  }

  beforeEach(() => {
    resetWakeForTest();
    clubs = [makeClub(15, '다라 GC', 160000), makeClub(12, '가나 CC', 150000, true)];
    withRounds = new Set();
    nextId = 100;
    failNext = null;
    api = installFakeApi((req) => {
      if (req.path === '/api/health') return healthOk();
      if (req.path === '/api/auth/me') return json(200, ME);
      if (req.path.startsWith('/api/golf-clubs')) return handleGolfClubs(req);
      return apiError(404, 'NOT_FOUND');
    });
  });
  afterEach(() => {
    resetWakeForTest();
    vi.unstubAllGlobals();
  });

  const rowNames = () =>
    within(screen.getByRole('list', { name: '내 골프장' }))
      .getAllByRole('link')
      .map((a) => a.getAttribute('aria-label'));

  async function openSettings() {
    const app = renderApp(['/', '/settings']);
    await screen.findByRole('list', { name: '내 골프장' });
    return app;
  }

  const nameInput = () => screen.getByLabelText('골프장 이름');
  const feeInput = () => screen.getByLabelText('기본 캐디피');
  const defaultSwitch = () => screen.getByRole('switch', { name: '기본 골프장으로 지정' });
  const submit = () => fireEvent.click(screen.getAllByRole('button', { name: '저장' })[1]!);

  it('SCR-05: C1 순서(기본 먼저, 이름 순) 그대로, 기본 골프장은 ★·"기본" 표시와 금액', async () => {
    await openSettings();
    expect(rowNames()).toEqual([
      '가나 CC, 기본 골프장, 기본 캐디피 150,000원, 수정',
      '다라 GC, 기본 캐디피 160,000원, 수정',
    ]);
    expect(screen.getByText('★')).toBeTruthy();
    expect(screen.getByText('기본')).toBeTruthy();
    expect(screen.getByText('160,000원')).toBeTruthy();
  });

  it('AC-004-1: 추가 → C2(이름 공백 제거, 정수 금액) → 토스트 → 설정 목록에 나타난다', async () => {
    const user = userEvent.setup();
    const { router } = await openSettings();
    await user.click(screen.getByRole('link', { name: '골프장 추가' }));
    expect(router.state.location.pathname).toBe('/settings/golf-clubs/new');
    // 이미 골프장이 있으면 기본 지정은 꺼진 채로 시작
    expect(defaultSwitch().getAttribute('aria-checked')).toBe('false');

    await user.type(nameInput(), '  마바 CC ');
    await user.type(feeInput(), '155,000원');
    expect((feeInput() as HTMLInputElement).value).toBe('155,000'); // 입력 중에도 쉼표 (ui-design §1.2)
    submit();

    expect(await screen.findByText('골프장을 추가했어요.')).toBeTruthy();
    await screen.findByRole('list', { name: '내 골프장' });
    expect(router.state.location.pathname).toBe('/settings');
    expect(writes().map((c) => [c.method, c.body])).toEqual([
      ['POST', { name: '마바 CC', defaultCaddyFee: 155000, isDefault: false }],
    ]);
    expect(rowNames()).toContain('마바 CC, 기본 캐디피 155,000원, 수정');
    // 설정에서 들어왔으므로 뒤로(기록을 쌓지 않음): /settings 다음 항목이 남지 않는다
    expect(router.state.historyAction).toBe('POP');
  });

  it('AC-004-1: 화면에서 먼저 검사 — 빈 이름·빈 금액은 두 칸 모두 문구, C2를 보내지 않고 첫 칸에 포커스', async () => {
    renderApp(['/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    submit();
    expect(screen.getByText('골프장 이름을 입력해 주세요.')).toBeTruthy();
    expect(screen.getByText('기본 캐디피를 입력해 주세요.')).toBeTruthy();
    expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    expect(nameInput().getAttribute('aria-describedby')).toContain(
      screen.getByText('골프장 이름을 입력해 주세요.').id,
    );
    expect(document.activeElement).toBe(nameInput());
    expect(writes()).toEqual([]);
  });

  it('AC-004-1·FR-006: 51자 이름·0원·1,000,001원은 보내지 않는다, 고치면 그 칸 문구가 사라진다', async () => {
    const user = userEvent.setup();
    renderApp(['/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    fireEvent.change(nameInput(), { target: { value: '가'.repeat(51) } });
    await user.type(feeInput(), '1000001');
    submit();
    expect(screen.getByText('골프장 이름은 50자 이하로 입력해 주세요.')).toBeTruthy();
    expect(
      screen.getByText('기본 캐디피는 1원 이상 1,000,000원 이하로 입력해 주세요.'),
    ).toBeTruthy();

    await user.clear(feeInput());
    expect(screen.queryByText(/기본 캐디피는 1원 이상/)).toBeNull();
    await user.type(feeInput(), '0');
    submit();
    expect(
      screen.getByText('기본 캐디피는 1원 이상 1,000,000원 이하로 입력해 주세요.'),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it('400 fields → 해당 칸 아래 서버 문구, 맞는 칸이 없으면 폼 위 배너', async () => {
    const user = userEvent.setup();
    renderApp(['/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    await user.type(nameInput(), '마바 CC');
    await user.type(feeInput(), '150000');
    failNext = json(400, {
      error: {
        code: 'VALIDATION_FAILED',
        message: '입력값을 확인해 주세요.',
        fields: [
          { field: 'defaultCaddyFee', code: 'OUT_OF_RANGE', message: '서버: 캐디피 범위' },
          { field: 'userId', code: 'UNKNOWN_FIELD', message: '서버: 모르는 필드' },
        ],
        requestId: 'req-400',
      },
    });
    submit();
    expect(await screen.findByText('서버: 캐디피 범위')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('서버: 모르는 필드');
    expect(feeInput().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(feeInput());
  });

  it('AC-004-2: 같은 이름 → 409 → 이름 칸 아래 중복 안내, 입력값 유지, 화면 그대로', async () => {
    const user = userEvent.setup();
    const { router } = renderApp(['/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    await user.type(nameInput(), '가나 CC');
    await user.type(feeInput(), '150000');
    submit();
    expect(await screen.findByText('이미 같은 이름의 골프장이 있습니다.')).toBeTruthy();
    expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    expect((nameInput() as HTMLInputElement).value).toBe('가나 CC');
    expect(router.state.location.pathname).toBe('/settings/golf-clubs/new');
    expect(clubs).toHaveLength(2);
  });

  it('500 → "다시 저장" 배너 + 오류 번호, 입력값 유지, 자동 재시도 없음 (ADR-0009)', async () => {
    const user = userEvent.setup();
    renderApp(['/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    await user.type(nameInput(), '마바 CC');
    await user.type(feeInput(), '150000');
    failNext = json(500, {
      error: { code: 'INTERNAL_ERROR', message: '서버 오류', requestId: 'req-500' },
    });
    submit();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('저장하지 못했어요. 다시 저장해 주세요.');
    expect(alert.textContent).toContain('오류 번호 req-500');
    expect((nameInput() as HTMLInputElement).value).toBe('마바 CC');
    expect(writes()).toHaveLength(1);
  });

  it('AC-004-3: 첫 골프장은 기본 지정이 켜진 채로 시작해 isDefault: true로 저장', async () => {
    clubs = [];
    const user = userEvent.setup();
    renderApp(['/settings', '/settings/golf-clubs/new']);
    await screen.findByLabelText('골프장 이름');
    expect(defaultSwitch().getAttribute('aria-checked')).toBe('true');
    await user.type(nameInput(), '가나 CC');
    await user.type(feeInput(), '150000');
    submit();
    await screen.findByText('골프장을 추가했어요.');
    expect(writes()[0]!.body).toEqual({
      name: '가나 CC',
      defaultCaddyFee: 150000,
      isDefault: true,
    });
  });

  it('AC-004-3: 다른 골프장을 기본으로 지정 → C3에 isDefault만 → 목록에 ★가 하나뿐, 새 기본이 맨 위', async () => {
    const user = userEvent.setup();
    await openSettings();
    await user.click(screen.getByRole('link', { name: /^다라 GC/ }));
    await screen.findByLabelText('골프장 이름');
    expect((nameInput() as HTMLInputElement).value).toBe('다라 GC');
    expect((feeInput() as HTMLInputElement).value).toBe('160,000');
    await user.click(defaultSwitch());
    expect(defaultSwitch().getAttribute('aria-checked')).toBe('true');
    // 상단 바 [저장]으로도 저장된다
    await user.click(screen.getAllByRole('button', { name: '저장' })[0]!);

    await screen.findByText('저장했어요.');
    await screen.findByRole('list', { name: '내 골프장' });
    expect(writes().map((c) => `${c.method} ${c.path} ${JSON.stringify(c.body)}`)).toEqual([
      'PATCH /api/golf-clubs/15 {"isDefault":true}',
    ]);
    await waitFor(() =>
      expect(rowNames()).toEqual([
        '다라 GC, 기본 골프장, 기본 캐디피 160,000원, 수정',
        '가나 CC, 기본 캐디피 150,000원, 수정',
      ]),
    );
    expect(screen.getAllByText('★')).toHaveLength(1);
  });

  it('AC-007-1·2: 기본 캐디피만 바꾸면 C3에 defaultCaddyFee만, 지난 기록은 그대로라는 안내', async () => {
    const user = userEvent.setup();
    renderApp(['/settings', '/settings/golf-clubs/12']);
    await screen.findByLabelText('골프장 이름');
    expect(screen.getByText(/바꿔도 지난 기록은 그대로예요/)).toBeTruthy();
    await user.clear(feeInput());
    await user.type(feeInput(), '160000');
    submit();
    await screen.findByText('저장했어요.');
    expect(writes().map((c) => c.body)).toEqual([{ defaultCaddyFee: 160000 }]);
  });

  it('수정: 바뀐 것이 없으면 C3를 보내지 않고 설정으로 돌아간다(빈 PATCH 400 방지)', async () => {
    const { router } = renderApp(['/settings', '/settings/golf-clubs/12']);
    await screen.findByLabelText('골프장 이름');
    submit();
    await screen.findByRole('list', { name: '내 골프장' });
    expect(router.state.location.pathname).toBe('/settings');
    expect(writes()).toEqual([]);
  });

  it('주소로 바로 들어온 수정 화면: 저장 뒤 /settings로 replace', async () => {
    const user = userEvent.setup();
    const { router } = renderApp(['/settings/golf-clubs/12']);
    await screen.findByLabelText('골프장 이름');
    await user.type(nameInput(), '2');
    submit();
    await screen.findByRole('list', { name: '내 골프장' });
    expect(router.state.location.pathname).toBe('/settings');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(writes()[0]!.body).toEqual({ name: '가나 CC2' });
  });

  it('캐시에 없는 ID → C1을 다시 불러오고, 그래도 없으면 "골프장을 찾을 수 없어요" + [설정으로]', async () => {
    renderApp(['/settings/golf-clubs/999']);
    expect(await screen.findByRole('heading', { name: '골프장을 찾을 수 없어요' })).toBeTruthy();
    expect(golfCalls().filter((c) => c.method === 'GET')).toHaveLength(2);
    expect(screen.getByRole('link', { name: '설정으로' }).getAttribute('href')).toBe('/settings');
  });

  it('잘못된 :id 형식은 요청 없이 "찾을 수 없어요"', async () => {
    renderApp(['/settings/golf-clubs/01']);
    expect(await screen.findByRole('heading', { name: '골프장을 찾을 수 없어요' })).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  describe('DLG-02 삭제 확인 창', () => {
    async function openDialog(id: number) {
      const app = renderApp(['/settings', `/settings/golf-clubs/${id}`]);
      await screen.findByLabelText('골프장 이름');
      fireEvent.click(screen.getByRole('button', { name: '골프장 삭제' }));
      const dialog = await screen.findByRole('dialog');
      return { ...app, dialog };
    }

    it('[취소]가 처음 포커스, 숨기면 지난 기록에 이름이 남는다는 안내. [취소]·Esc·뒤로 가기 = 아무것도 안 바뀜', async () => {
      const { dialog, router } = await openDialog(12);
      expect(within(dialog).getByText(/‘가나 CC’을\(를\) 삭제할까요\?/)).toBeTruthy();
      expect(within(dialog).getByText(/지난 기록·통계에는 이름이 그대로 남아요/)).toBeTruthy();
      expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: '취소' }));
      // 대화상자는 주소를 바꾸지 않고 기록 항목만 쌓는다 (ADR-0009)
      expect(router.state.location.pathname).toBe('/settings/golf-clubs/12');

      fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.pathname).toBe('/settings/golf-clubs/12');

      fireEvent.click(screen.getByRole('button', { name: '골프장 삭제' }));
      fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: '골프장 삭제' }));
      await screen.findByRole('dialog');
      await act(() => router.navigate(-1)); // 휴대폰 뒤로 가기
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.state.location.pathname).toBe('/settings/golf-clubs/12');

      expect(writes()).toEqual([]);
      expect(clubs).toHaveLength(2);
    });

    it('AC-004-4·5: 라운드 있는 기본 골프장 → result hidden → 숨김 + 기본 해제 안내, 목록에서 사라짐', async () => {
      withRounds.add(12);
      const { dialog, router } = await openDialog(12);
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

      expect(
        await screen.findByText(
          '기록이 있어 목록에서 숨겼어요. 지난 기록에는 그대로 보여요. 기본 골프장 지정도 해제됐어요.',
        ),
      ).toBeTruthy();
      await screen.findByRole('list', { name: '내 골프장' });
      expect(router.state.location.pathname).toBe('/settings');
      expect(rowNames()).toEqual(['다라 GC, 기본 캐디피 160,000원, 수정']);
      expect(screen.queryByText('★')).toBeNull();
      expect(writes().map((c) => `${c.method} ${c.path}`)).toEqual(['DELETE /api/golf-clubs/12']);
      // 수정 화면·대화상자 기록 항목까지 되돌아가 뒤로 가기로 지운 골프장 화면에 가지 않는다
      expect(router.state.historyAction).toBe('POP');
    });

    it('AC-004-4: 라운드 있는 일반 골프장 → 숨김 안내(기본 해제 문구 없음)', async () => {
      withRounds.add(15);
      const { dialog } = await openDialog(15);
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      expect(
        await screen.findByText('기록이 있어 목록에서 숨겼어요. 지난 기록에는 그대로 보여요.'),
      ).toBeTruthy();
    });

    it('AC-004-6: 라운드 없는 골프장 → result deleted → "삭제했어요."', async () => {
      const { dialog } = await openDialog(15);
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      expect(await screen.findByText('삭제했어요.')).toBeTruthy();
      await screen.findByRole('list', { name: '내 골프장' });
      expect(rowNames()).toEqual(['가나 CC, 기본 골프장, 기본 캐디피 150,000원, 수정']);
    });

    it('C4 실패(500) → 창 안에 오류, 창은 열린 채, 자동 재시도 없음', async () => {
      const { dialog } = await openDialog(15);
      failNext = json(500, {
        error: { code: 'INTERNAL_ERROR', message: '서버 오류', requestId: 'req-del' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      const alert = await within(dialog).findByRole('alert');
      expect(alert.textContent).toContain('삭제하지 못했어요. 다시 시도해 주세요.');
      expect(alert.textContent).toContain('오류 번호 req-del');
      expect(writes()).toHaveLength(1);
      expect(clubs).toHaveLength(2);
    });

    it('C4 404(다른 기기에서 이미 삭제) → 창 닫고 C1 다시 불러와 "찾을 수 없어요"', async () => {
      const { dialog } = await openDialog(15);
      clubs = clubs.filter((c) => c.id !== 15);
      fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
      expect(await screen.findByRole('heading', { name: '골프장을 찾을 수 없어요' })).toBeTruthy();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
