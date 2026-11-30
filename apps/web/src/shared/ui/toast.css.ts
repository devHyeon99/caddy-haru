import { style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 화면 하단 토스트 — ui-design §1.2. 탭 바가 있는 화면에서는 그 위로 올린다(56px + 안전 영역)
export const region = style({
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: `calc(${vars.space.md} + env(safe-area-inset-bottom))`,
  display: 'flex',
  justifyContent: 'center',
  padding: `0 ${vars.size.gutter}`,
  pointerEvents: 'none',
  zIndex: 200,
  selectors: {
    'body:has([data-tab-bar]) &': {
      bottom: `calc(56px + ${vars.space.md} + env(safe-area-inset-bottom))`,
    },
    // 달력(홈)의 떠 있는 [＋ 라운드 추가](52px) 위로
    'body:has([data-add-round]) &': {
      bottom: `calc(56px + 52px + ${vars.space.sm} + ${vars.space.md} + env(safe-area-inset-bottom))`,
    },
  },
});

export const toast = style({
  margin: 0,
  width: '100%',
  maxWidth: `calc(${vars.size.contentMax} - ${vars.size.gutter} * 2)`,
  padding: `${vars.space.sm} ${vars.space.md}`,
  minHeight: vars.size.touchMin,
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.sm,
  borderRadius: vars.radius.md,
  background: 'rgba(26, 28, 30, 0.92)',
  color: '#ffffff',
  fontSize: '15px',
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});

export const message = style({ flex: 1, minWidth: 0 });

/** 토스트 안 버튼 — 눌리는 영역 44px (AC-N001-2). 영역 바깥은 누름이 통과하므로 여기만 받는다 */
export const action = style({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.sm}`,
  color: '#9fe3c0',
  fontWeight: 700,
  textDecoration: 'none',
  pointerEvents: 'auto',
  whiteSpace: 'nowrap',
  selectors: {
    '&:focus-visible': { outline: '3px solid #ffffff', outlineOffset: '-3px' },
  },
});
