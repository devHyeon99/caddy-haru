import { expect, test } from '@playwright/test';
import { installFakeApi, makeClub } from './fake-api';
import { expectMobileLayout } from './layout-checks';

// T-W01·T-W02 (AC-N001-1·2) — 달력·라운드·통계 밖의 화면 360×640 (ui-design §4.1~§4.3·§4.10·§4.11)
// SCR-06 로그인 · SCR-00 깨우기 · SCR-05 설정 · SCR-05f 골프장 추가·수정 · DLG-02 · 없는 주소

const LONG = '마바 컨트리클럽 이름이 아주아주 긴 골프장 서른 글자';

test.describe('그 밖의 화면 레이아웃', () => {
  test('SCR-06 로그인: 처음·오류 안내', async ({ page }) => {
    await installFakeApi(page, { loggedIn: false });
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: '카카오 로그인' })).toBeVisible();
    await expectMobileLayout(page, 'SCR-06 처음');

    await page.goto('/login?error=cancelled');
    await expect(page.getByRole('alert')).toBeVisible();
    await expectMobileLayout(page, 'SCR-06 오류 안내');
  });

  test('SCR-00 깨우기: 서버가 잠들어 있으면 1.5초 뒤 안내, 깨어나면 화면으로', async ({ page }) => {
    const api = await installFakeApi(page, { healthStatus: 503 });
    await page.goto('/settings');
    await expect(page.getByText('캐디하루')).toBeVisible();
    // 1.5초 뒤부터 보이는 깨우기 안내 (NFR-002)
    await expect(page.getByRole('heading', { name: '서버를 깨우는 중이에요' })).toBeVisible({
      timeout: 5000,
    });
    await expectMobileLayout(page, 'SCR-00 깨우는 중');
    api.healthStatus = 200;
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible({ timeout: 15000 });
  });

  test('SCR-05 설정·SCR-05f 골프장 추가·수정·DLG-02: 긴 이름·큰 금액·오류', async ({ page }) => {
    await installFakeApi(page, {
      clubs: [makeClub(12, '가나 CC', 160000, true), makeClub(15, LONG, 1000000)],
    });
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: '설정' })).toBeVisible();
    await expect(page.getByRole('list', { name: '내 골프장' })).toContainText('1,000,000원');
    await expectMobileLayout(page, 'SCR-05 긴 이름·최대 금액');

    await page.goto('/settings/golf-clubs/new');
    await expect(page.getByRole('heading', { name: '골프장 추가' })).toBeVisible();
    await expectMobileLayout(page, 'SCR-05f 추가 처음');
    await page.getByRole('button', { name: '저장' }).last().tap();
    await expect(page.getByLabel('골프장 이름')).toHaveAttribute('aria-invalid', 'true');
    await expectMobileLayout(page, 'SCR-05f 빈 칸 오류');

    await page.goto('/settings/golf-clubs/15');
    await expect(page.getByRole('heading', { name: '골프장 수정' })).toBeVisible();
    await expect(page.getByLabel('골프장 이름')).toHaveValue(LONG);
    await expectMobileLayout(page, 'SCR-05f 수정 긴 이름');

    await page.getByRole('button', { name: '골프장 삭제' }).tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectMobileLayout(page, 'DLG-02 긴 이름');
  });

  test('없는 주소: 페이지를 찾을 수 없어요', async ({ page }) => {
    await installFakeApi(page);
    await page.goto('/nope');
    await expect(page.getByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeVisible();
    await expectMobileLayout(page, '없는 주소');
  });
});
