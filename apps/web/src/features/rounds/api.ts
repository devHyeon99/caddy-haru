import type { CreateRoundRequest, Round, RoundListResponse } from '@caddy-haru/shared';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../shared/api/client';
import { keysToInvalidateAfterRoundChange, queryKeys } from '../../shared/api/query-keys';

// 라운드 API D1·D3 — api-spec §8 (FR-001·002·005·008)
// 캐시 키 `rounds`에는 D1의 `items` 배열을 그대로 둔다(ADR-0009 "Query 기본값")

/** D1 `GET /api/rounds?date=` — 그날 기록(부 자동 선택 AC-005-1·2, 사용 중인 부 표시) */
export async function fetchRoundsByDate(date: string, signal?: AbortSignal): Promise<Round[]> {
  const res = await apiFetch<RoundListResponse>(`/api/rounds?date=${date}`, { signal });
  return res.items;
}

/** `date`가 null이면(날짜 칸이 비었거나 잘못됨) 불러오지 않는다 */
export function useRoundsByDate(date: string | null) {
  return useQuery({
    queryKey: queryKeys.roundsByDate(date ?? ''),
    queryFn: ({ signal }) => fetchRoundsByDate(date!, signal),
    enabled: date !== null,
  });
}

/** D3 `POST /api/rounds` (AC-001-1, AC-002-1, AC-008-*) */
export function createRound(body: CreateRoundRequest): Promise<Round> {
  return apiFetch<Round>('/api/rounds', { method: 'POST', body });
}

/**
 * D3 성공 → 그날 D1 캐시에 바로 넣은 뒤(부 순서 유지) 그 달·그날·월 통계를 다시 불러온다 (AC-001-1, ui-design §1.4).
 * 바로 넣는 이유: 토스트의 [같은 날 하나 더]를 누르면 다시 받기 전에도 다음 빈 부가 골라져야 한다(AC-005-2).
 */
export function applySavedRound(queryClient: QueryClient, saved: Round) {
  queryClient.setQueryData<Round[]>(queryKeys.roundsByDate(saved.playedOn), (prev) =>
    prev ? [...prev.filter((r) => r.id !== saved.id), saved].sort((a, b) => a.slot - b.slot) : prev,
  );
  for (const queryKey of keysToInvalidateAfterRoundChange(saved.playedOn)) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
