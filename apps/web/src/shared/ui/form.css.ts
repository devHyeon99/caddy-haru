import { globalStyle, keyframes, style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 입력 화면 공통 — 상단 바·입력란·금액 입력·오류·배너·스피너·확인 창 (ui-design §1.1·§1.2·§1.3)
// SCR-05f(골프장)·SCR-02(라운드)가 같이 쓴다. 360px 기준, 누르는 요소 44px 이상 (AC-N001-1·2)

// ── 상단 바 ──
export const topBar = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.sm,
  margin: `calc(-1 * ${vars.space.sm}) 0 ${vars.space.lg}`,
});

export const topTitle = style({
  flex: 1,
  margin: 0,
  fontSize: vars.font.sizeTitle,
  textAlign: 'center',
});

export const iconButton = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: vars.size.touchMin,
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.sm}`,
  border: 'none',
  borderRadius: vars.radius.md,
  background: 'transparent',
  color: vars.color.text,
  font: 'inherit',
  fontSize: '22px',
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});

export const textButton = style([
  iconButton,
  {
    fontSize: vars.font.sizeBody,
    fontWeight: 700,
    color: vars.color.primary,
    selectors: { '&:disabled': { opacity: 0.5, cursor: 'default' } },
  },
]);

// ── 폼 ──
export const form = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space.lg,
});

export const field = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space.xs,
});

export const label = style({ fontWeight: 600, fontSize: '15px' });

const inputBase = style({
  width: '100%',
  height: '48px',
  padding: `0 ${vars.space.md}`,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  color: vars.color.text,
  font: 'inherit',
  // iOS 확대 방지 — 16px 이상 (ui-design §1.1)
  fontSize: '16px',
  selectors: {
    '&:focus': { outline: `2px solid ${vars.color.primary}`, outlineOffset: '-1px' },
    '&[aria-invalid="true"]': { borderColor: vars.color.danger },
  },
});

export const input = inputBase;

/** 금액 입력: 오른쪽 정렬 + 뒤에 "원" 고정 글자 (ui-design §1.2) */
export const amountWrap = style({ position: 'relative' });

export const amountInput = style([
  inputBase,
  { textAlign: 'right', paddingRight: '40px', fontVariantNumeric: 'tabular-nums' },
]);

export const amountUnit = style({
  position: 'absolute',
  right: vars.space.md,
  top: '50%',
  transform: 'translateY(-50%)',
  color: vars.color.textMuted,
  pointerEvents: 'none',
});

export const hint = style({
  margin: 0,
  fontSize: '13px',
  color: vars.color.textMuted,
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});

export const fieldError = style({
  margin: 0,
  fontSize: '14px',
  color: vars.color.danger,
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});

/** 스위치 행 — 행 전체가 눌리는 영역(44px 이상) */
export const switchRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.md,
  width: '100%',
  minHeight: vars.size.touchMin,
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: vars.color.text,
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
    '&:disabled': { cursor: 'default', opacity: 0.6 },
  },
});

export const switchLabel = style({ flex: 1, fontWeight: 600, fontSize: '15px' });

export const switchTrack = style({
  position: 'relative',
  flexShrink: 0,
  width: '52px',
  height: '32px',
  borderRadius: '16px',
  background: vars.color.border,
  transition: 'background 0.15s',
  selectors: {
    '[aria-checked="true"] &': { background: vars.color.primary },
  },
});

export const switchThumb = style({
  position: 'absolute',
  top: '3px',
  left: '3px',
  width: '26px',
  height: '26px',
  borderRadius: '50%',
  background: '#ffffff',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
  transition: 'transform 0.15s',
  selectors: {
    '[aria-checked="true"] &': { transform: 'translateX(20px)' },
  },
  '@media': { '(prefers-reduced-motion: reduce)': { transition: 'none' } },
});

export const actions = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space.sm,
});

export const banner = style({
  margin: `0 0 ${vars.space.md}`,
  padding: `${vars.space.sm} ${vars.space.md}`,
  borderRadius: vars.radius.md,
  background: '#fdecea',
  color: vars.color.danger,
  fontSize: '15px',
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});

export const bannerNote = style({ display: 'block', fontSize: '13px', marginTop: vars.space.xs });

export const infoBox = style({
  margin: 0,
  padding: `${vars.space.sm} ${vars.space.md}`,
  borderRadius: vars.radius.md,
  background: vars.color.surface,
  color: vars.color.textMuted,
  lineHeight: 1.5,
});

const spin = keyframes({ to: { transform: 'rotate(360deg)' } });

export const spinner = style({
  width: '18px',
  height: '18px',
  borderRadius: '50%',
  border: '2px solid currentColor',
  borderTopColor: 'transparent',
  animation: `${spin} 0.9s linear infinite`,
  '@media': { '(prefers-reduced-motion: reduce)': { animation: 'none' } },
});

// ── 확인 창 (DLG-01·02) ──
export const dialogOverlay = style({
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.45)',
  zIndex: 100,
});

export const dialogCard = style({
  position: 'fixed',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: `calc(100% - ${vars.size.gutter} * 2)`,
  maxWidth: '360px',
  padding: vars.space.lg,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space.sm,
  zIndex: 101,
  ':focus': { outline: 'none' },
});

export const dialogTitle = style({
  margin: 0,
  fontSize: '18px',
  fontWeight: 700,
  lineHeight: 1.4,
  wordBreak: 'break-all',
});

export const dialogText = style({
  margin: 0,
  color: vars.color.textMuted,
  lineHeight: 1.5,
  wordBreak: 'keep-all',
});

export const dialogActions = style({
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: vars.space.sm,
  marginTop: vars.space.md,
});

globalStyle(`${dialogActions} > button`, { height: '48px' });
