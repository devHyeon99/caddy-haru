import { globalStyle, keyframes, style } from '@vanilla-extract/css';
import { vars } from '../../shared/styles/theme.css';

// SCR-05 골프장 목록 · SCR-05f 추가·수정 · DLG-02 — ui-design §4.7·§4.10
// 360px 기준, 누르는 요소 44px 이상 (AC-N001-1·2)

// ── SCR-05 목록 ──
export const list = style({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  overflow: 'hidden',
});

globalStyle(`${list} > li + li`, { borderTop: `1px solid ${vars.color.border}` });

/** 목록 행 56px → SCR-05f 수정 */
export const row = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space.sm,
  minHeight: '56px',
  padding: `0 ${vars.space.md}`,
  color: vars.color.text,
  textDecoration: 'none',
  background: vars.color.bg,
  selectors: {
    '&:active': { background: vars.color.surface },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '-3px' },
  },
});

export const star = style({
  width: '16px',
  flexShrink: 0,
  color: vars.color.primary,
  textAlign: 'center',
});

/** 긴 이름은 말줄임 (AC-N001-1) */
export const rowName = style({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const badge = style({
  flexShrink: 0,
  padding: '2px 8px',
  borderRadius: '999px',
  background: '#e3f1ea',
  color: vars.color.primary,
  fontSize: '13px',
  fontWeight: 600,
});

export const rowFee = style({ flexShrink: 0, whiteSpace: 'nowrap' });

export const chevron = style({ flexShrink: 0, color: vars.color.textMuted });

export const emptyText = style({
  margin: 0,
  padding: `${vars.space.md} 0`,
  color: vars.color.textMuted,
  lineHeight: 1.5,
});

/** [＋ 골프장 추가] 52px — 링크지만 버튼 모양 */
export const addLink = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.space.sm,
  height: '52px',
  marginTop: vars.space.sm,
  borderRadius: vars.radius.md,
  border: `1px dashed ${vars.color.border}`,
  color: vars.color.primary,
  fontWeight: 600,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});

// ── SCR-05f 상단 바 ──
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

// ── SCR-05f 폼 ──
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

/** 빨간 버튼 52px — [골프장 삭제], DLG-02 [삭제] */
/** [골프장 삭제]는 [저장]과 떨어뜨려 잘못 누르지 않게 (ui-design §1.1 요소 간격) */
export const deleteSection = style({ marginTop: vars.space.lg });

export const dangerButton = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.space.sm,
  width: '100%',
  height: '52px',
  padding: `0 ${vars.space.md}`,
  border: 'none',
  borderRadius: vars.radius.md,
  background: vars.color.danger,
  color: '#ffffff',
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
  selectors: {
    '&:disabled': { cursor: 'default', opacity: 0.6 },
    '&:focus-visible': { outline: `3px solid ${vars.color.danger}`, outlineOffset: '2px' },
  },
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

// ── DLG-02 ──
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
