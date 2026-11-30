import { style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 버튼 — ui-design §1.1: 주요 버튼 높이 52px·폭 100%, 누르는 요소 최소 44px (AC-N001-2)
const base = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.space.sm,
  width: '100%',
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.md}`,
  border: 'none',
  borderRadius: vars.radius.md,
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
  selectors: {
    '&:disabled': { cursor: 'default', opacity: 0.6 },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});

export const primary = style([
  base,
  { height: '52px', background: vars.color.primary, color: vars.color.onPrimary },
]);

export const secondary = style([
  base,
  {
    height: '52px',
    background: vars.color.surface,
    color: vars.color.text,
    border: `1px solid ${vars.color.border}`,
  },
]);

/** 빨간 채운 버튼 52px — DLG-01 [삭제] (ui-design §4.7) */
export const danger = style([
  base,
  { height: '52px', background: vars.color.danger, color: '#ffffff' },
]);

/** 빨간 글씨 테두리 버튼 52px — SCR-02e [라운드 삭제] (ui-design §4.6) */
export const dangerOutline = style([
  base,
  {
    height: '52px',
    background: vars.color.surface,
    color: vars.color.danger,
    border: `1px solid ${vars.color.danger}`,
  },
]);
