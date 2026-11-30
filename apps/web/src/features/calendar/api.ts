import type { MonthlyStatsResponse, Round, RoundListResponse } from '@caddy-haru/shared';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../shared/api/client';
import { queryKeys } from '../../shared/api/query-keys';

// 달력 SCR-03의 데이터 — E1(날짜별 합계·월 합계) + D1(`month`, 시트의 라운드 목록)을 동시에 부른다 (ui-design §4.8)

/** E1 `GET /api/stats/monthly?month=` (FR-010·011) — 통계 화면(SCR-04)도 같은 키를 쓴다 */
export function useMonthlyStats(month: string) {
  return useQuery({
    queryKey: queryKeys.monthlyStats(month),
    queryFn: ({ signal }) =>
      apiFetch<MonthlyStatsResponse>(`/api/stats/monthly?month=${month}`, { signal }),
  });
}

/** D1 `GET /api/rounds?month=` — 날짜 → 부 순 (AC-005-5) */
export function useRoundsByMonth(month: string) {
  return useQuery({
    queryKey: queryKeys.roundsByMonth(month),
    queryFn: async ({ signal }): Promise<Round[]> =>
      (await apiFetch<RoundListResponse>(`/api/rounds?month=${month}`, { signal })).items,
  });
}
