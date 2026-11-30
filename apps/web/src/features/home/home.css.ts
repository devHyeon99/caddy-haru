import { style } from '@vanilla-extract/css';
import { vars } from '../../shared/styles/theme.css';

/** [＋ 라운드 추가] — 주요 버튼 52px·폭 100% (ui-design §1.1, AC-N001-2) */
export const addRound = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '52px',
  margin: `${vars.space.md} 0`,
  borderRadius: vars.radius.md,
  background: vars.color.primary,
  color: vars.color.onPrimary,
  fontWeight: 700,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});
