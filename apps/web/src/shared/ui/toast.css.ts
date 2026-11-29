import { style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 화면 하단 토스트 — ui-design §1.2. 탭 바가 생기면 그 위로 올린다(56px + 안전 영역)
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
});

export const toast = style({
  margin: 0,
  width: '100%',
  maxWidth: `calc(${vars.size.contentMax} - ${vars.size.gutter} * 2)`,
  padding: `${vars.space.sm} ${vars.space.md}`,
  minHeight: vars.size.touchMin,
  display: 'flex',
  alignItems: 'center',
  borderRadius: vars.radius.md,
  background: 'rgba(26, 28, 30, 0.92)',
  color: '#ffffff',
  fontSize: '15px',
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});
