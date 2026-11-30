import { style } from '@vanilla-extract/css';
import { vars } from '../../shared/styles/theme.css';
import { TAB_BAR_HEIGHT } from '../../shared/ui/tab-bar.css';

// SCR-03 달력·SCR-03d 날짜 시트 — ui-design §4.8 (AC-N001-1·2)
// 7칸 × 약 46px ≤ 본문 328px, 칸 높이 60px

export const header = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space.sm,
  marginTop: vars.space.sm,
});

export const navButton = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: vars.size.touchMin,
  height: vars.size.touchMin,
  border: 'none',
  borderRadius: vars.radius.md,
  background: 'transparent',
  color: vars.color.text,
  font: 'inherit',
  fontSize: '18px',
  cursor: 'pointer',
  selectors: {
    '&:disabled': { opacity: 0.3, cursor: 'default' },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const monthHeading = style({ margin: 0 });

export const monthTitle = style({
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.sm}`,
  border: 'none',
  background: 'transparent',
  color: vars.color.text,
  font: 'inherit',
  fontSize: vars.font.sizeTitle,
  fontWeight: 700,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const summary = style({
  margin: `${vars.space.xs} 0 ${vars.space.md}`,
  minHeight: '24px',
  textAlign: 'center',
  color: vars.color.textMuted,
  fontVariantNumeric: 'tabular-nums',
});

export const grid = style({
  width: '100%',
  borderCollapse: 'collapse',
  tableLayout: 'fixed',
  touchAction: 'pan-y',
});

export const weekday = style({
  height: '28px',
  fontSize: '13px',
  fontWeight: 600,
  color: vars.color.textMuted,
  selectors: {
    '&:first-child': { color: vars.color.danger },
  },
});

export const cell = style({ padding: '1px' });

export const day = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: '1px',
  width: '100%',
  height: '60px',
  minWidth: vars.size.touchMin,
  padding: `${vars.space.xs} 0 0`,
  border: 'none',
  borderRadius: '8px',
  background: 'transparent',
  color: vars.color.text,
  font: 'inherit',
  cursor: 'pointer',
  overflow: 'hidden',
  selectors: {
    '&:disabled': { cursor: 'default' },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const dayWithRounds = style({ background: vars.color.surface });

export const dayNumber = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '24px',
  height: '24px',
  borderRadius: '50%',
  fontSize: '14px',
  fontVariantNumeric: 'tabular-nums',
});

/** 오늘은 숫자에 동그라미 */
export const today = style({
  background: vars.color.primary,
  color: vars.color.onPrimary,
  fontWeight: 700,
});

export const dayCount = style({
  fontSize: '11px',
  lineHeight: 1.2,
  fontWeight: 700,
  color: vars.color.primary,
  fontVariantNumeric: 'tabular-nums',
});

export const dayIncome = style({
  maxWidth: '100%',
  fontSize: '11px',
  lineHeight: 1.2,
  letterSpacing: '-0.3px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  fontVariantNumeric: 'tabular-nums',
});

export const retry = style({
  marginTop: vars.space.sm,
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.md}`,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  color: vars.color.text,
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
});

// ── SCR-03d 날짜 시트 (화면 아래에서 올라옴, 최대 높이 80%) ──

export const sheetOverlay = style({
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.45)',
  zIndex: 100,
});

export const sheet = style({
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 101,
  maxWidth: vars.size.contentMax,
  maxHeight: '80vh',
  margin: '0 auto',
  overflowY: 'auto',
  padding: `${vars.space.sm} ${vars.size.gutter} calc(${vars.space.lg} + env(safe-area-inset-bottom))`,
  borderRadius: `${vars.radius.md} ${vars.radius.md} 0 0`,
  background: vars.color.bg,
  ':focus': { outline: 'none' },
});

/** 손잡이 — 모양만(끌어서 닫기 없음, ADR-0009 개정) */
export const handle = style({
  width: '40px',
  height: '4px',
  margin: `0 auto ${vars.space.sm}`,
  borderRadius: '2px',
  background: vars.color.border,
});

export const sheetHeader = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space.sm,
});

export const sheetTitle = style({ margin: 0, fontSize: '18px', fontWeight: 700 });

export const sheetTotal = style({
  margin: `0 0 ${vars.space.md}`,
  color: vars.color.textMuted,
  fontVariantNumeric: 'tabular-nums',
});

export const roundList = style({
  listStyle: 'none',
  margin: `0 0 ${vars.space.md}`,
  padding: 0,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  overflow: 'hidden',
});

export const roundRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.sm,
  minHeight: '64px',
  padding: `${vars.space.sm} ${vars.space.md}`,
  background: vars.color.surface,
  color: vars.color.text,
  textDecoration: 'none',
  selectors: {
    'li + li > &': { borderTop: `1px solid ${vars.color.border}` },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const roundBody = style({ flex: 1, minWidth: 0 });

export const roundMain = style({
  display: 'flex',
  alignItems: 'baseline',
  gap: vars.space.sm,
});

export const roundSlot = style({ flexShrink: 0, fontWeight: 700 });

export const roundClub = style({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const roundIncome = style({
  flexShrink: 0,
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
});

export const roundDetail = style({
  display: 'block',
  margin: `2px 0 0`,
  fontSize: '13px',
  color: vars.color.textMuted,
  fontVariantNumeric: 'tabular-nums',
  wordBreak: 'keep-all',
});

export const chevron = style({ flexShrink: 0, color: vars.color.textMuted });

export const addLink = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '52px',
  borderRadius: vars.radius.md,
  background: vars.color.primary,
  color: vars.color.onPrimary,
  fontWeight: 700,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});

export const fullNote = style({
  margin: `${vars.space.sm} 0 0`,
  textAlign: 'center',
  fontSize: '14px',
  color: vars.color.textMuted,
});

export const empty = style({ margin: `0 0 ${vars.space.md}`, color: vars.color.textMuted });

// ── 홈 [＋ 라운드 추가] — 탭 바 바로 위에 늘 떠 있음 (ui-design §4.4·§4.8, AC-N001-3) ──

const ADD_BUTTON_HEIGHT = '52px';

export const addRound = style({
  position: 'fixed',
  left: '50%',
  transform: 'translateX(-50%)',
  bottom: `calc(${TAB_BAR_HEIGHT} + ${vars.space.sm} + env(safe-area-inset-bottom))`,
  zIndex: 40,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: `calc(100% - ${vars.size.gutter} * 2)`,
  maxWidth: `calc(${vars.size.contentMax} - ${vars.size.gutter} * 2)`,
  height: ADD_BUTTON_HEIGHT,
  borderRadius: vars.radius.md,
  background: vars.color.primary,
  color: vars.color.onPrimary,
  fontWeight: 700,
  textDecoration: 'none',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.text}`, outlineOffset: '2px' },
  },
});

/** 떠 있는 버튼 높이만큼 본문 아래를 더 비운다 (마지막 주가 가리지 않게) */
export const pageWithAddButton = style({
  paddingBottom: `calc(${TAB_BAR_HEIGHT} + ${ADD_BUTTON_HEIGHT} + ${vars.space.lg} + env(safe-area-inset-bottom))`,
});

export const noClubs = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space.sm,
  marginBottom: vars.space.md,
});

export const noClubsLink = style({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.sm}`,
  color: vars.color.primary,
  fontWeight: 700,
  textDecoration: 'none',
});
