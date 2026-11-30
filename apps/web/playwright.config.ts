import { defineConfig, devices } from '@playwright/test';

// 화면 E2E — test-plan §5 (T-W01·02·03), ADR-0010
// API는 page.route로 가짜 응답을 준다(e2e/fake-api.ts) → 서버·DB 없이 Vite 개발 서버만 띄운다.
// 뷰포트 360×640 = ui-design §1.1 기준 화면(AC-N001-1)
const PORT = 5179;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium-360', use: { browserName: 'chromium' } }],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
