import { expect, type Page, test } from '@playwright/test';
import { installFakeApi, makeRound } from './fake-api';
import { expectMobileLayout } from './layout-checks';

// SCR-02e 라운드 수정·DLG-01 삭제 — 360×640 (ui-design §4.6·§4.7, test-plan §5)

const DAY = '2026-12-03';

/** 달력(홈)의 오늘 칸 → 시트 → 행으로 수정 화면에 들어간다 (ui-design §4.4) */
async function openTodayRow(page: Page, row: RegExp = /1부\s*가나 CC/) {
  await page.goto('/');
  await page.locator('button[aria-current="date"]').tap();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expectMobileLayout(page, '달력 오늘 시트');
  await sheet.getByRole('link', { name: row }).tap();
}

test.describe('SCR-02e 라운드 수정·DLG-01 삭제', () => {
  test('T-W01·T-W02 AC-N001-1·2 수정 화면·삭제 확인 창에서 가로 스크롤 없음, 누르는 요소 44px 이상', async ({
    page,
  }) => {
    const round = {
      ...makeRound(1, DAY),
      golfClub: { id: 9, name: '마바 컨트리클럽 이름이 아주 긴 숨긴 골프장', hidden: true },
      nineExtCount: 2,
      nineExtFee: 1000000,
      overFee: 1000000,
    };
    await installFakeApi(page, { rounds: [round, makeRound(2, DAY)] });

    await page.goto(`/rounds/${round.id}`);
    await expect(page.getByRole('heading', { name: '라운드 수정' })).toBeVisible();
    await expect(page.getByRole('radio', { name: '2부 (기록 있음)' })).toBeDisabled();
    await expect(page.getByText('✎ 직접 입력함')).toBeVisible();
    await expectMobileLayout(page, 'SCR-02e 숨긴 골프장·직접 입력·최대 금액');

    await page.getByRole('button', { name: '라운드 삭제' }).tap();
    const dialog = page.getByRole('dialog', { name: '라운드를 삭제할까요?' });
    await expect(dialog).toBeVisible();
    await expectMobileLayout(page, 'DLG-01');
  });

  test('T-W10 AC-003-3 기기 뒤로 가기 = 취소, [삭제]를 눌러야만 D5 → 달력 시트 + 토스트', async ({
    page,
  }) => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    const api = await installFakeApi(page, { rounds: [makeRound(1, today)] });
    await openTodayRow(page);
    await expect(page.getByRole('heading', { name: '라운드 수정' })).toBeVisible();
    await expect(page.getByRole('radio', { name: '1부' })).toBeChecked();

    await page.getByRole('button', { name: '라운드 삭제' }).tap();
    const dialog = page.getByRole('dialog', { name: '라운드를 삭제할까요?' });
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/rounds\/901$/);
    expect(api.deletes).toHaveLength(0);

    await page.getByRole('button', { name: '라운드 삭제' }).tap();
    await dialog.getByRole('button', { name: '삭제' }).tap();
    await expect(page.getByRole('status')).toContainText('삭제했어요');
    await expect(page).toHaveURL(new RegExp(`/\\?month=.+&date=${today}$`));
    await expect(page.getByRole('dialog').getByText('기록이 없어요')).toBeVisible();
    expect(api.deletes).toEqual(['/api/rounds/901']);
    await expectMobileLayout(page, '달력 시트 삭제 뒤');
  });

  test('AC-003-1 캐디피를 바꿔 저장 → 바뀐 필드만 D4, 달력 시트 금액 갱신', async ({ page }) => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    const api = await installFakeApi(page, { rounds: [makeRound(1, today)] });
    await openTodayRow(page, /1부\s*가나 CC\s*160,000원/);
    await page.getByLabel(/^캐디피/).fill('150000');
    await page.getByRole('button', { name: '저장' }).first().tap();
    await expect(page.getByRole('status')).toContainText('수정했어요');
    await expect(page).toHaveURL(new RegExp(`&date=${today}$`));
    expect(api.patches).toEqual([{ caddyFee: 150000 }]);
    await expect(page.getByRole('link', { name: /1부\s*가나 CC\s*150,000원/ })).toBeVisible();
  });
});
