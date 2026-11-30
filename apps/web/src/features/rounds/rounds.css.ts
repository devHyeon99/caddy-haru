import { style } from '@vanilla-extract/css';
import { vars } from '../../shared/styles/theme.css';

// SCR-02 라운드 추가 — ui-design §4.5. 공통 입력 스타일은 shared/ui/form.css.ts
// 360px 기준(본문 328px), 누르는 요소 44px 이상 (AC-N001-1·2)

/** 날짜(132px) + 부(3칸) 한 줄 */
export const dateSlotRow = style({
  display: 'grid',
  gridTemplateColumns: '132px 1fr',
  gap: vars.space.sm,
  alignItems: 'start',
});

/**
 * 날짜 칸: "12월 3일 (수) ▾" 글자 위에 투명한 `<input type="date">`를 겹쳐
 * 누르면 기기 날짜 선택기가 뜨게 한다(표시 형식은 우리가, 선택은 기기가).
 */
export const dateBox = style({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space.xs,
  height: '48px',
  padding: `0 ${vars.space.sm} 0 ${vars.space.md}`,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
  selectors: {
    '&:focus-within': { outline: `2px solid ${vars.color.primary}`, outlineOffset: '-1px' },
    '&[data-invalid="true"]': { borderColor: vars.color.danger },
  },
});

export const dateNative = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  margin: 0,
  padding: 0,
  border: 'none',
  opacity: 0,
  // iOS 확대 방지 — 16px 이상
  fontSize: '16px',
  cursor: 'pointer',
});

export const caret = style({ color: vars.color.textMuted, fontSize: '12px' });

/** 세그먼트 버튼 묶음 — 부 [1부][2부][3부], 나인추가 [없음][1회][2회] */
export const segment = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: vars.space.xs,
});

export const segmentButton = style({
  position: 'relative',
  minHeight: '48px',
  minWidth: vars.size.touchMin,
  padding: 0,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  color: vars.color.text,
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
  selectors: {
    '&[aria-checked="true"]': {
      background: vars.color.primary,
      borderColor: vars.color.primary,
      color: vars.color.onPrimary,
    },
    '&:disabled': { cursor: 'default', background: vars.color.surface, color: '#9aa0a6' },
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
    '[aria-invalid="true"] > &[aria-checked="true"]': {
      background: vars.color.danger,
      borderColor: vars.color.danger,
    },
  },
});

/** 이미 기록된 부: 회색 + 아래 점 (ui-design §4.5) */
export const usedDot = style({
  position: 'absolute',
  left: '50%',
  bottom: '6px',
  width: '5px',
  height: '5px',
  marginLeft: '-2.5px',
  borderRadius: '50%',
  background: '#9aa0a6',
});

/** 골프장 선택 — 긴 이름은 말줄임 (AC-N001-1) */
export const select = style({
  width: '100%',
  height: '48px',
  padding: `0 ${vars.space.md}`,
  border: `1px solid ${vars.color.border}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg,
  color: vars.color.text,
  font: 'inherit',
  fontSize: '16px',
  textOverflow: 'ellipsis',
  selectors: {
    '&:focus': { outline: `2px solid ${vars.color.primary}`, outlineOffset: '-1px' },
    '&[aria-invalid="true"]': { borderColor: vars.color.danger },
  },
});

export const labelRow = style({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: vars.space.sm,
});

export const optional = style({ fontWeight: 400, color: vars.color.textMuted, fontSize: '14px' });

export const manualBadge = style({ fontSize: '13px', color: vars.color.primary, fontWeight: 600 });

/** [자동 계산으로 되돌리기] 텍스트 버튼 44px */
export const linkButton = style({
  alignSelf: 'flex-start',
  minHeight: vars.size.touchMin,
  padding: `0 ${vars.space.xs}`,
  border: 'none',
  background: 'transparent',
  color: vars.color.primary,
  font: 'inherit',
  fontSize: '15px',
  fontWeight: 600,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});

/** 이 라운드 수입 — 실시간 합계 */
export const incomeBox = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space.sm,
  minHeight: '52px',
  padding: `0 ${vars.space.md}`,
  borderRadius: vars.radius.md,
  background: vars.color.surface,
});

export const incomeValue = style({
  fontWeight: 700,
  fontSize: '18px',
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
});

/** SCR-02e [라운드 삭제]는 [저장]과 24px 떨어뜨린다 (ui-design §4.6, SCR-05f와 같음) */
export const deleteArea = style({ marginTop: vars.space.lg });

/** DLG-01 안 라운드 요약 — "12월 3일 1부 · 가나 CC" / "260,000원" */
export const dialogSummary = style({
  margin: 0,
  fontWeight: 600,
  color: vars.color.text,
});

/** "라운드를 찾을 수 없어요" 화면의 [달력으로] 52px */
export const homeLink = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '52px',
  marginTop: vars.space.md,
  borderRadius: vars.radius.md,
  border: `1px solid ${vars.color.border}`,
  color: vars.color.text,
  fontWeight: 600,
  textDecoration: 'none',
  selectors: {
    '&:focus-visible': { outline: `3px solid ${vars.color.primary}`, outlineOffset: '2px' },
  },
});
