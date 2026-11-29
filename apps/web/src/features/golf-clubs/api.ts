import type {
  CreateGolfClubRequest,
  DeleteGolfClubResponse,
  GolfClub,
  GolfClubListResponse,
  UpdateGolfClubRequest,
} from '@caddy-haru/shared';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../shared/api/client';
import { keysToInvalidateAfterGolfClubChange, queryKeys } from '../../shared/api/query-keys';

// 골프장 API C1~C4 — api-spec §7 (FR-004, FR-006, FR-007)
// 캐시 키 `golfClubs`에는 C1의 `items` 배열을 그대로 둔다(ADR-0009 "Query 기본값")

/** C1 `GET /api/golf-clubs` — 기본 골프장 먼저, 그다음 이름 순 */
export async function fetchGolfClubs(signal?: AbortSignal): Promise<GolfClub[]> {
  const res = await apiFetch<GolfClubListResponse>('/api/golf-clubs', { signal });
  return res.items;
}

export function useGolfClubs() {
  return useQuery({
    queryKey: queryKeys.golfClubs(),
    queryFn: ({ signal }) => fetchGolfClubs(signal),
  });
}

/** C2 `POST /api/golf-clubs` (AC-004-1·2·3) */
export function createGolfClub(body: CreateGolfClubRequest): Promise<GolfClub> {
  return apiFetch<GolfClub>('/api/golf-clubs', { method: 'POST', body });
}

/** C3 `PATCH /api/golf-clubs/:id` — 바뀐 필드만 보낸다 (ui-design §4.10, AC-007-1·2·3) */
export function updateGolfClub(id: number, body: UpdateGolfClubRequest): Promise<GolfClub> {
  return apiFetch<GolfClub>(`/api/golf-clubs/${id}`, { method: 'PATCH', body });
}

/** C4 `DELETE /api/golf-clubs/:id` — `result`: 라운드가 있으면 `hidden`, 없으면 `deleted` (AC-004-4·5·6) */
export function deleteGolfClub(id: number): Promise<DeleteGolfClubResponse> {
  return apiFetch<DeleteGolfClubResponse>(`/api/golf-clubs/${id}`, { method: 'DELETE' });
}

/**
 * C1과 같은 순서 — 기본 골프장 먼저, 그다음 이름을 코드 포인트 순으로(서버 `COLLATE "C"`와 같음)
 */
export function sortGolfClubs(items: GolfClub[]): GolfClub[] {
  return [...items].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return compareCodePoints(a.name, b.name);
  });
}

function compareCodePoints(a: string, b: string): number {
  const ac = [...a];
  const bc = [...b];
  for (let i = 0; i < Math.min(ac.length, bc.length); i++) {
    const diff = ac[i]!.codePointAt(0)! - bc[i]!.codePointAt(0)!;
    if (diff !== 0) return diff;
  }
  return ac.length - bc.length;
}

/**
 * C2·C3 성공 → C1 캐시를 바로 고친 뒤 다시 불러온다 (ADR-0009: 저장 성공 시 캐시 갱신)
 * 바로 고치는 이유: 설정 화면으로 돌아갔을 때 ★가 옛 자리에 잠깐 보이지 않게(AC-004-3 "기본은 하나뿐").
 * 그 뒤 무효화로 서버 값을 다시 받는다(서버가 기본 지정을 옮긴 결과가 정답).
 */
export function applySavedGolfClub(queryClient: QueryClient, saved: GolfClub) {
  queryClient.setQueryData<GolfClub[]>(queryKeys.golfClubs(), (prev) => {
    if (!prev) return prev;
    const others = prev
      .filter((club) => club.id !== saved.id)
      .map((club) => (saved.isDefault && club.isDefault ? { ...club, isDefault: false } : club));
    return sortGolfClubs([...others, saved]);
  });
  invalidateAfterChange(queryClient);
}

/** C4 성공 → 숨김·삭제 모두 목록에서 사라진다 (AC-004-4·6) */
export function applyDeletedGolfClub(queryClient: QueryClient, id: number) {
  queryClient.setQueryData<GolfClub[]>(queryKeys.golfClubs(), (prev) =>
    prev?.filter((club) => club.id !== id),
  );
  invalidateAfterChange(queryClient);
}

function invalidateAfterChange(queryClient: QueryClient) {
  for (const queryKey of keysToInvalidateAfterGolfClubChange()) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
