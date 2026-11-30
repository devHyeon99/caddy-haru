// 라운드 화면 주소 — ui-design §2

/** SCR-02 라운드 추가 */
export function newRoundPath(date: string): string {
  return `/rounds/new?date=${date}`;
}

/** SCR-02e 라운드 수정 */
export function roundPath(id: number): string {
  return `/rounds/${id}`;
}

export const NEW_GOLF_CLUB_PATH = '/settings/golf-clubs/new';

/** SCR-05f로 보낼 때 함께 넘기는 기록 상태 — 골프장을 저장하면 이 날짜로 SCR-02에 돌아온다 (AC-001-5) */
export interface GolfClubFirstState {
  afterSaveRoundDate?: string;
}
