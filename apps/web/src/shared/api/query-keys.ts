// 쿼리 키는 이 파일에서만 만든다 — ADR-0009, ui-design §1.4
// month: 'YYYY-MM', date: 'YYYY-MM-DD'

export const queryKeys = {
  /** B4 `GET /api/auth/me` — 인증 가드 (AC-040-4) */
  me: () => ['auth', 'me'] as const,
  golfClubs: () => ['golfClubs'] as const,
  roundsByMonth: (month: string) => ['rounds', { month }] as const,
  roundsByDate: (date: string) => ['rounds', { date }] as const,
  /** D2 라운드 1건 (SCR-02e). `rounds`로 시작해 골프장 변경 무효화에도 함께 걸린다 */
  round: (id: number) => ['rounds', { id }] as const,
  monthlyStats: (month: string) => ['stats', 'monthly', { month }] as const,
};

/**
 * 라운드 저장·수정·삭제 뒤 무효화할 키 — AC-001-1, AC-003-1·4
 * 그 달의 E1·D1(month)과 그날의 D1(date)
 */
export function keysToInvalidateAfterRoundChange(playedOn: string) {
  const month = playedOn.slice(0, 7);
  return [
    queryKeys.roundsByMonth(month),
    queryKeys.roundsByDate(playedOn),
    queryKeys.monthlyStats(month),
  ];
}

/**
 * 골프장 추가·수정·삭제(C2~C4) 뒤 무효화할 키 — ADR-0009, api-spec §7
 * C1 목록과, 라운드 목록 전부(라운드 응답의 `golfClub.name`·`hidden`이 바뀔 수 있음: 이름 변경, AC-004-4 숨김)
 */
export function keysToInvalidateAfterGolfClubChange() {
  return [queryKeys.golfClubs(), ['rounds'] as const];
}
