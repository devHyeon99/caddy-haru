import { expect, type Page } from '@playwright/test';

/**
 * T-W01 (AC-N001-1): 가로 스크롤 없음 — 문서 폭이 화면 폭(360px)을 넘지 않는다
 * T-W02 (AC-N001-2): 보이는 누르는 요소는 모두 44×44 이상
 */
export async function expectMobileLayout(page: Page, state: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.scrollingElement!.scrollWidth,
    clientWidth: document.scrollingElement!.clientWidth,
  }));
  expect(scrollWidth, `${state}: 가로 스크롤`).toBeLessThanOrEqual(clientWidth);

  const small = await page.evaluate(() => {
    const selector =
      'button, a[href], input, select, textarea, [role=button], [role=tab], [role=radio], [role=switch]';
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ el, rect }) => {
        const style = getComputedStyle(el);
        // 화면에 없는 요소(숨김)는 뺀다. 투명 날짜 입력은 날짜 칸 전체를 덮으므로 크기를 잰다
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden';
      })
      .filter(({ rect }) => rect.width < 44 || rect.height < 44)
      .map(
        ({ el, rect }) =>
          `${el.tagName} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim()}" ${Math.round(rect.width)}×${Math.round(rect.height)}`,
      );
  });
  expect(small, `${state}: 44px보다 작은 누르는 요소`).toEqual([]);
}
