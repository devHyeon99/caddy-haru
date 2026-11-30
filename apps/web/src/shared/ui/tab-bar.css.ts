import { style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 하단 탭 바 — 높이 56px + 안전 영역, 탭 3개 (ui-design §1.1, AC-N001-2)
export const TAB_BAR_HEIGHT = '56px';

export const bar = style({
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 50,
  display: 'flex',
  justifyContent: 'center',
  paddingBottom: 'env(safe-area-inset-bottom)',
  background: vars.color.bg,
  borderTop: `1px solid ${vars.color.border}`,
});

export const list = style({
  display: 'flex',
  width: '100%',
  maxWidth: vars.size.contentMax,
  margin: 0,
  padding: 0,
  listStyle: 'none',
});

export const item = style({ flex: 1 });

export const tab = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: TAB_BAR_HEIGHT,
  minWidth: vars.size.touchMin,
  color: vars.color.textMuted,
  fontSize: '15px',
  fontWeight: 600,
  textDecoration: 'none',
  selectors: {
    '&[aria-current="page"]': { color: vars.color.primary, fontWeight: 700 },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

/** 탭 바가 있는 화면의 본문 — 마지막 내용이 탭 바에 가리지 않게 */
export const pageWithTabBar = style({
  paddingBottom: `calc(${TAB_BAR_HEIGHT} + ${vars.space.lg} + env(safe-area-inset-bottom))`,
});
