import { expect, test } from '@playwright/test';
import { installFakeApi, makeRound } from './fake-api';
import { expectMobileLayout } from './layout-checks';

// SCR-04 통계 — 360×640 (ui-design §4.9, test-plan §5)

test.describe('SCR-04 통계', () => {
  test('T-W01·T-W02 AC-N001-1·2 최대 금액대·빈 달에서 가로 스크롤 없음, 누르는 요소 44px 이상', async ({
    page,
  }) => {
    // 한 달 최대 금액대: 31일 × 3부, 1부마다 캐디피·나인추가 2회·오버피 각 1,000,000 → 총수입 1억 5,500만 원
    const rounds = [];
    let id = 900;
    for (let d = 1; d <= 31; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      rounds.push({
        ...makeRound(1, date),
        id: id++,
        caddyFee: 1000000,
        nineExtCount: 2,
        nineExtFee: 1000000,
        overFee: 1000000,
        income: 3000000,
        roundHalfUnits: 4,
      });
      rounds.push({ ...makeRound(2, date), id: id++, caddyFee: 1000000, income: 1000000 });
      rounds.push({ ...makeRound(3, date), id: id++, caddyFee: 1000000, income: 1000000 });
    }
    await installFakeApi(page, { rounds });
    await page.goto('/stats?month=2026-12');
    await expect(page.getByTestId('income-total')).toHaveText('155,000,000원');
    await expect(page.getByText('93건 + 나인추가 62회')).toBeVisible();
    await expectMobileLayout(page, 'SCR-04 최대 금액대');

    // 빈 달로 이동
    await page.getByRole('button', { name: '이전 달' }).tap();
    await expect(page.getByTestId('income-total')).toHaveText('0원');
    await expect(page).toHaveURL(/\/stats\?month=2026-11$/);
    await expectMobileLayout(page, 'SCR-04 빈 달');
  });

  test('달력 → 통계 탭 → 이번 달 통계', async ({ page }) => {
    await installFakeApi(page, { rounds: [] });
    await page.goto('/');
    await page
      .getByRole('navigation', { name: '주요 화면' })
      .getByRole('link', { name: '통계' })
      .tap();
    await expect(page.getByRole('heading', { name: '통계', level: 1 })).toBeVisible();
    await expect(page.getByTestId('income-total')).toHaveText('0원');
  });
});
