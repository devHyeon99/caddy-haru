import { style } from '@vanilla-extract/css';
import { vars } from '../../shared/styles/theme.css';

// SCR-04 통계 — ui-design §4.9 (AC-N001-1·2). 본문 328px, 아래 두 칸은 160px씩

export const totalBlock = style({
  marginTop: vars.space.lg,
});

export const totalLabel = style({
  margin: 0,
  color: vars.color.textMuted,
  fontSize: '15px',
});

export const totalValue = style({
  margin: `${vars.space.xs} 0 0`,
  fontSize: '32px',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
  overflowWrap: 'anywhere',
});

export const breakdown = style({
  margin: `${vars.space.lg} 0 0`,
  padding: `${vars.space.sm} ${vars.space.md}`,
  borderRadius: vars.radius.md,
  background: vars.color.surface,
});

export const breakdownRow = style({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: vars.space.sm,
  minHeight: '36px',
  paddingBlock: vars.space.xs,
});

export const breakdownLabel = style({ margin: 0, color: vars.color.text });

export const breakdownValue = style({
  margin: 0,
  fontWeight: 600,
  fontVariantNumeric: 'tabular-nums',
  textAlign: 'right',
});

export const cards = style({
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: vars.space.sm,
  marginTop: vars.space.md,
});

export const card = style({
  minWidth: 0,
  padding: vars.space.md,
  borderRadius: vars.radius.md,
  border: `1px solid ${vars.color.border}`,
});

export const cardLabel = style({
  margin: 0,
  color: vars.color.textMuted,
  fontSize: '14px',
});

export const cardValue = style({
  margin: `${vars.space.xs} 0 0`,
  fontSize: '22px',
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
  overflowWrap: 'anywhere',
});

export const cardNote = style({
  margin: `${vars.space.xs} 0 0`,
  color: vars.color.textMuted,
  fontSize: '13px',
});

export const footnote = style({
  margin: `${vars.space.lg} 0 0`,
  color: vars.color.textMuted,
  fontSize: '13px',
});

export const loading = style({
  marginTop: vars.space.lg,
  color: vars.color.textMuted,
  textAlign: 'center',
});
