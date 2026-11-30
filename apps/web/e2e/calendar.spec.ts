import { expect, test } from '@playwright/test';
import { installFakeApi, makeRound } from './fake-api';
import { expectMobileLayout } from './layout-checks';

// SCR-03 달력·SCR-03d 날짜 시트 — 360×640 (ui-design §4.8, test-plan §5)

const MONTH = '2026-12';

/** 하루 최대 금액대: 1부 캐디피·나인추가 2회·오버피 각 1,000,000 + 2·3부 → 칸 금액 "500만" (ui-design §8) */
function busyDay(date: string) {
  return [
    {
      ...makeRound(1, date),
      id: 801,
      golfClub: { id: 9, name: '마바 컨트리클럽 이름이 아주 긴 숨긴 골프장', hidden: true },
      caddyFee: 1000000,
      nineExtCount: 2,
      nineExtFee: 1000000,
      overFee: 1000000,
      income: 3000000,
      roundHalfUnits: 4,
    },
    { ...makeRound(2, date), id: 802, caddyFee: 1000000, income: 1000000 },
    { ...makeRound(3, date), id: 803, caddyFee: 1000000, income: 1000000 },
  ];
}

test.describe('SCR-03 달력·SCR-03d 날짜 시트', () => {
  test('T-W01·T-W02 AC-N001-1·2 달력·시트에서 가로 스크롤 없음, 누르는 요소 44px 이상', async ({
    page,
  }) => {
    await installFakeApi(page, {
      rounds: [...busyDay('2026-12-05'), { ...makeRound(1, '2026-12-03'), id: 804 }],
    });
    await page.goto(`/?month=${MONTH}`);
    await expect(page.getByText('합계 5,160,000원 · 5라운드')).toBeVisible();
    const busy = page.getByRole('button', { name: '12월 5일 (토), 4라운드, 5,000,000원' });
    await expect(busy).toContainText('500만');
    // 칸 금액이 칸 안에 다 들어간다 (말줄임 없음)
    const fits = await busy
      .locator('span')
      .last()
      .evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits, '칸 금액 "500만"이 46px 칸 안에').toBe(true);
    await expectMobileLayout(page, 'SCR-03 최대 금액대');

    await busy.tap();
    const sheet = page.getByRole('dialog', { name: '12월 5일 (토)' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: '＋ 이 날 라운드 추가' })).toBeDisabled();
    await expectMobileLayout(page, 'SCR-03d 긴 골프장 이름·최대 금액·모두 찬 날');
  });

  test('T-W10 AC-010-3 날짜 → 시트, 기기 뒤로 가기 = 닫기(date 제거)', async ({ page }) => {
    await installFakeApi(page, { rounds: [makeRound(1, '2026-12-03')] });
    await page.goto(`/?month=${MONTH}`);
    await page.getByRole('button', { name: /^12월 3일 \(목\), 1라운드/ }).tap();
    const sheet = page.getByRole('dialog', { name: '12월 3일 (목)' });
    await expect(sheet).toBeVisible();
    await expect(page).toHaveURL(/month=2026-12&date=2026-12-03$/);
    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/\?month=2026-12$/);
  });

  test('AC-010-3·AC-003-1 시트 → 수정 → 저장 → 시트로 돌아와 금액 갱신', async ({ page }) => {
    const api = await installFakeApi(page, { rounds: [makeRound(1, '2026-12-03')] });
    await page.goto(`/?month=${MONTH}`);
    await page.getByRole('button', { name: /^12월 3일 \(목\),/ }).tap();
    const sheet = page.getByRole('dialog', { name: '12월 3일 (목)' });
    await sheet.getByRole('link', { name: /1부\s*가나 CC/ }).tap();
    await expect(page.getByRole('heading', { name: '라운드 수정' })).toBeVisible();

    const fee = page.getByLabel(/^캐디피/);
    await fee.fill('170000');
    await page.getByRole('button', { name: '저장' }).first().tap();
    await expect(sheet).toBeVisible();
    expect(api.patches).toEqual([{ caddyFee: 170000 }]);
    await expect(sheet.getByText('1라운드 · 170,000원')).toBeVisible();
    await expect(page.getByRole('status')).toContainText('수정했어요');
    await expectMobileLayout(page, 'SCR-03d 저장 뒤 토스트');
  });

  test('AC-010-4 빈 날짜 → 그 날짜로 SCR-02, 저장 → 달력 칸에 반영', async ({ page }) => {
    const api = await installFakeApi(page);
    await page.goto(`/?month=${MONTH}`);
    await expect(page.getByText('합계 0원 · 0라운드')).toBeVisible();
    await page.getByRole('button', { name: '12월 10일 (목), 기록 없음' }).tap();
    await expect(page).toHaveURL(/\/rounds\/new\?date=2026-12-10$/);
    await page.getByRole('button', { name: '저장' }).first().tap();
    await expect(page).toHaveURL(/\/\?month=2026-12$/);
    expect(api.posts).toHaveLength(1);
    await expect(
      page.getByRole('button', { name: '12월 10일 (목), 1라운드, 160,000원' }),
    ).toBeVisible();
    await expect(page.getByText('합계 160,000원 · 1라운드')).toBeVisible();
    // 토스트가 떠 있는 [＋ 라운드 추가]·하단 탭 바를 가리지 않는다 (ui-design §4.8)
    const toastBox = await page.getByRole('status').locator('p').boundingBox();
    const addBox = await page.getByRole('link', { name: '＋ 라운드 추가' }).boundingBox();
    expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(addBox!.y);
  });

  test('ui-design §4.8 6줄 달(2026-08)에도 마지막 주가 떠 있는 버튼에 가리지 않는다', async ({
    page,
  }) => {
    await installFakeApi(page, { rounds: [makeRound(1, '2026-08-31')] });
    await page.goto('/?month=2026-08');
    const last = page.getByRole('button', { name: /^8월 31일 \(월\),/ });
    await expect(last).toBeVisible();
    const lastBox = await last.boundingBox();
    const addBox = await page.getByRole('link', { name: '＋ 라운드 추가' }).boundingBox();
    expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(addBox!.y);
    await expectMobileLayout(page, 'SCR-03 6줄 달');
  });
});
