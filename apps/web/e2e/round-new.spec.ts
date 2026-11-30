import { expect, test } from '@playwright/test';
import { installFakeApi, makeRound } from './fake-api';
import { expectMobileLayout } from './layout-checks';

// SCR-02 라운드 추가 — 360×640 (ui-design §4.5·§5, test-plan §5)

const DAY = '2026-12-03';

test.describe('SCR-02 라운드 추가', () => {
  test('T-W03 AC-N001-3 달력(홈) → [＋ 라운드 추가] → [오버피] → 20000 → [저장] = 3탭 + 입력 1회로 D3 한 번', async ({
    page,
  }) => {
    const api = await installFakeApi(page);
    await page.goto('/');
    const add = page.getByRole('link', { name: '＋ 라운드 추가' });
    await expect(add).toBeVisible();

    let taps = 0;
    await add.tap(); // ①
    taps++;
    await expect(page.getByRole('heading', { name: '라운드 추가' })).toBeVisible();
    await page.getByLabel(/^오버피/).tap(); // ② (기존 0이 전체 선택돼 덮어씀)
    taps++;
    await page.keyboard.type('20000');
    await page.getByRole('button', { name: '저장' }).first().tap(); // ③ 상단 바(문서 순서상 첫 [저장])
    taps++;

    await expect(page.getByRole('status')).toContainText('저장했어요');
    expect(taps).toBe(3);
    expect(api.posts).toHaveLength(1);
    expect(api.posts[0]).toMatchObject({
      slot: 1,
      golfClubId: 12,
      caddyFee: 160000,
      overFee: 20000,
    });
    await expect(page).toHaveURL('/');
  });

  test('T-W01·T-W02 AC-N001-1·2 화면 상태마다 가로 스크롤 없음, 누르는 요소 44px 이상', async ({
    page,
  }) => {
    const api = await installFakeApi(page, { rounds: [makeRound(1, '2026-12-04')] });

    await page.goto('/');
    await expect(page.getByRole('link', { name: '＋ 라운드 추가' })).toBeVisible();
    await expectMobileLayout(page, '달력(홈)');

    await page.goto(`/rounds/new?date=${DAY}`);
    await expect(page.getByRole('radio', { name: '1부' })).toBeChecked();
    await expectMobileLayout(page, 'SCR-02 처음');

    // 긴 골프장 이름을 고른 상태 (말줄임)
    await page.getByLabel('골프장').selectOption('15');
    await expectMobileLayout(page, 'SCR-02 긴 골프장 이름');

    // 나인추가 + 직접 입력 + 최대 금액
    await page.getByLabel('골프장').selectOption('12');
    await page.getByRole('radio', { name: '2회' }).tap();
    await page.getByLabel(/^나인추가 금액/).fill('1000000');
    await page.getByLabel(/^오버피/).fill('1000000');
    await expect(page.getByText('✎ 직접 입력함')).toBeVisible();
    await expect(page.getByRole('button', { name: '자동 계산으로 되돌리기' })).toBeVisible();
    await expectMobileLayout(page, 'SCR-02 나인추가 직접 입력');

    // AC-008-7 2부로 바꿈 → 부 칸 오류
    await page.getByRole('radio', { name: '2부' }).tap();
    await expect(page.getByText(/나인추가는 1부에만 기록할 수 있습니다/)).toBeVisible();
    await expectMobileLayout(page, 'SCR-02 나인추가 부 오류');

    // AC-001-2 빈 칸 오류
    await page.getByRole('radio', { name: '없음' }).tap();
    await page.getByLabel(/^캐디피/).fill('');
    await page.getByRole('button', { name: '저장' }).last().tap();
    await expect(page.getByText('캐디피를 입력해 주세요.')).toBeVisible();
    await expectMobileLayout(page, 'SCR-02 빈 칸 오류');

    // 다른 날(1부 기록 있음) → 1부 회색 점
    await page.getByLabel('날짜').fill('2026-12-04');
    await expect(page.getByRole('radio', { name: '1부 (기록 있음)' })).toBeDisabled();
    await expectMobileLayout(page, 'SCR-02 기록 있는 부');

    // 500 배너
    await page.getByLabel(/^캐디피/).fill('160000');
    api.failNextPost = {
      status: 500,
      body: {
        error: { code: 'INTERNAL_ERROR', message: '잠시 후', requestId: 'req-0123456789abcdef' },
      },
    };
    await page.getByRole('button', { name: '저장' }).last().tap();
    await expect(page.getByRole('alert')).toContainText('오류 번호 req-0123456789abcdef');
    await expectMobileLayout(page, 'SCR-02 500 배너');

    // 버릴까요? 확인 창
    await page.getByRole('button', { name: '뒤로 가기' }).tap();
    await expect(page.getByRole('dialog', { name: '입력한 내용을 버릴까요?' })).toBeVisible();
    await expectMobileLayout(page, 'SCR-02 버릴까요');
    await page.getByRole('button', { name: '계속 입력' }).tap();

    // 저장 → 토스트 [같은 날 하나 더]
    await page.getByRole('button', { name: '저장' }).last().tap();
    const toastAction = page.getByRole('status').getByRole('link', { name: '같은 날 하나 더' });
    await expect(toastAction).toBeVisible();
    await expectMobileLayout(page, '토스트');
  });

  test('AC-005-4 1·2·3부가 모두 찬 날은 저장할 수 없다', async ({ page }) => {
    await installFakeApi(page, {
      rounds: [makeRound(1, DAY), makeRound(2, DAY), makeRound(3, DAY)],
    });
    await page.goto(`/rounds/new?date=${DAY}`);
    await expect(page.getByText(/1·2·3부가 모두 기록돼 있어요/)).toBeVisible();
    for (const b of await page.getByRole('button', { name: '저장' }).all())
      await expect(b).toBeDisabled();
    await expectMobileLayout(page, 'SCR-02 모두 찬 날');
  });

  test('T-W10 기기 뒤로 가기 = "버릴까요?" 확인 창, [버리기] → 이전 화면', async ({ page }) => {
    await installFakeApi(page);
    await page.goto('/');
    await page.getByRole('link', { name: '＋ 라운드 추가' }).tap();
    await page.getByLabel(/^오버피/).fill('20000');
    await page.goBack();
    const dialog = page.getByRole('dialog', { name: '입력한 내용을 버릴까요?' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/rounds\/new/);
    await dialog.getByRole('button', { name: '버리기' }).tap();
    await expect(page).toHaveURL('/');
  });
});
