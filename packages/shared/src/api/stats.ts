// 통계 API 타입 — api-spec.md §9 E1 (FR-010, FR-011)

/** 공통 응답 객체 `IncomeSummary` — 금액은 원 단위 정수, 라운드 수는 반 라운드 단위 (data-model §5) */
export interface IncomeSummary {
  incomeTotal: number;
  caddyFeeTotal: number;
  nineExtFeeTotal: number;
  overFeeTotal: number;
  /** 라운드 건수 */
  roundCount: number;
  /** 환산 라운드 수 × 2 (나인추가 1회 = +1, Q-024) */
  roundHalfUnits: number;
  nineExtCountTotal: number;
  /** 라운드 0건이면 null → 화면 "-" (AC-011-2) */
  averageIncomePerRound: number | null;
}

/** E1 `days` 한 줄 — 라운드가 있는 날짜만 (AC-010-1·5) */
export interface MonthlyStatsDay {
  /** `YYYY-MM-DD` */
  date: string;
  roundCount: number;
  roundHalfUnits: number;
  incomeTotal: number;
}

/** E1 `GET /api/stats/monthly?month=YYYY-MM` */
export interface MonthlyStatsResponse {
  /** `YYYY-MM` */
  month: string;
  summary: IncomeSummary;
  /** 날짜 오름차순 */
  days: MonthlyStatsDay[];
}
