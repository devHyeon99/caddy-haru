import type {
  CreateRoundRequest,
  Round,
  RoundListResponse,
  UpdateRoundRequest,
} from '@caddy-haru/shared';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../shared/api/client';
import { keysToInvalidateAfterRoundChange, queryKeys } from '../../shared/api/query-keys';

// 라운드 API D1~D5 — api-spec §8 (FR-001·002·003·005·008)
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

/** D2 `GET /api/rounds/:id` — SCR-02e 처음 값 (FR-003). 없거나 남의 라운드면 404 ROUND_NOT_FOUND */
export function useRound(id: number | null) {
  return useQuery({
    queryKey: queryKeys.round(id ?? 0),
    queryFn: ({ signal }) => apiFetch<Round>(`/api/rounds/${id}`, { signal }),
    enabled: id !== null,
  });
}

/** D4 `PATCH /api/rounds/:id` — 바뀐 필드만 (AC-003-1·2) */
export function updateRound(id: number, body: UpdateRoundRequest): Promise<Round> {
  return apiFetch<Round>(`/api/rounds/${id}`, { method: 'PATCH', body });
}

/** D5 `DELETE /api/rounds/:id` — 204 (AC-003-3) */
export function deleteRound(id: number): Promise<void> {
  return apiFetch<void>(`/api/rounds/${id}`, { method: 'DELETE' });
}

function removeFromDay(queryClient: QueryClient, playedOn: string, id: number) {
  queryClient.setQueryData<Round[]>(queryKeys.roundsByDate(playedOn), (prev) =>
    prev ? prev.filter((r) => r.id !== id) : prev,
  );
}

/**
 * D4 성공 → 바뀌기 전 날짜와 새 날짜 둘 다 반영한다 (AC-003-1, ui-design §1.4).
 * 날짜를 옮겼으면 옛 날짜 D1에서 빼고, D2 캐시는 응답으로 바꾼다.
 */
export function applyUpdatedRound(queryClient: QueryClient, before: Round, saved: Round) {
  if (before.playedOn !== saved.playedOn) {
    removeFromDay(queryClient, before.playedOn, saved.id);
    for (const queryKey of keysToInvalidateAfterRoundChange(before.playedOn)) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }
  queryClient.setQueryData(queryKeys.round(saved.id), saved);
  applySavedRound(queryClient, saved);
}

/** D5 성공 → 그날 D1에서 바로 빼고 그 달·그날·월 통계를 다시 불러온다 (AC-003-4) */
export function applyDeletedRound(queryClient: QueryClient, deleted: Round) {
  removeFromDay(queryClient, deleted.playedOn, deleted.id);
  queryClient.removeQueries({ queryKey: queryKeys.round(deleted.id), exact: true });
  for (const queryKey of keysToInvalidateAfterRoundChange(deleted.playedOn)) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
