import type { IncomeSummary } from '@caddy-haru/shared';

// SCR-04 통계 화면의 표시 계산 — ui-design §4.9 (FR-011)

/** SCR-04 주소 — 달 이동은 `month`만 바꾼다 (ADR-0009) */
export function statsPath(month: string): string {
  return `/stats?month=${month}`;
}

/** 라운드 수 칸 아래 설명 — `2건 + 나인추가 1회` / 나인추가 없으면 `2건` (Q-024, AC-011-5) */
export function roundCountDetail(
  summary: Pick<IncomeSummary, 'roundCount' | 'nineExtCountTotal'>,
): string {
  const base = `${summary.roundCount}건`;
  return summary.nineExtCountTotal > 0 ? `${base} + 나인추가 ${summary.nineExtCountTotal}회` : base;
}
