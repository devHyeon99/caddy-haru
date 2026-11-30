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

/** 오늘 기록 — 행 56px, 누르면 SCR-02e (ui-design §4.4) */
export const todayTitle = style({
  margin: `${vars.space.lg} 0 ${vars.space.sm}`,
  fontSize: '15px',
  fontWeight: 600,
  color: vars.color.textMuted,
});

export const roundList = style({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  overflow: 'hidden',
});

export const roundRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.sm,
  minHeight: '56px',
  padding: `0 ${vars.space.md}`,
  background: vars.color.surface,
  color: vars.color.text,
  textDecoration: 'none',
  selectors: {
    'li + li > &': { borderTop: `1px solid ${vars.color.border}` },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const roundSlot = style({ flexShrink: 0, fontWeight: 700 });

export const roundClub = style({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const roundIncome = style({ flexShrink: 0, fontWeight: 600 });

export const empty = style({ margin: 0, color: vars.color.textMuted });
