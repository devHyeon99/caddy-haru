import { globalStyle, style } from '@vanilla-extract/css';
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

// 입력 화면 공통 스타일은 shared/ui/form.css.ts (SCR-02와 같이 씀)
export {
  topBar,
  topTitle,
  iconButton,
  textButton,
  form,
  field,
  label,
  input,
  amountWrap,
  amountInput,
  amountUnit,
  hint,
  fieldError,
  actions,
  infoBox,
  switchRow,
  switchLabel,
  switchTrack,
  switchThumb,
  banner,
  bannerNote,
  spinner,
  dialogOverlay,
  dialogCard,
  dialogTitle,
  dialogText,
  dialogActions,
} from '../../shared/ui/form.css';
