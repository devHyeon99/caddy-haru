import { Link } from 'react-router';
import { formatDateLabel, todayInSeoul } from '../../shared/lib/date';
import { formatWon } from '../../shared/lib/money';
import * as layout from '../../shared/ui/layout.css';
import { useGolfClubs } from '../golf-clubs/api';
import { useRoundsByDate } from '../rounds/api';
import { newRoundPath, roundPath } from '../rounds/paths';
import * as s from './home.css';

// 임시 홈: 인증 가드(AC-040-4) 뒤에 보이는 자리. [라운드 추가]와 오늘 기록(→ SCR-02e)만. SCR-01 홈(이번 달 요약, FR-011)은 통계 때 교체한다.
export function HomePage() {
  const today = todayInSeoul();
  // ui-design §1.4: 홈을 열 때 C1·D1(오늘)을 미리 불러둔다 → [라운드 추가]를 누르면 폼이 바로 채워진다 (AC-N001-3)
  useGolfClubs();
  const day = useRoundsByDate(today);
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>캐디하루</h1>
      <Link to={newRoundPath(today)} className={s.addRound}>
        ＋ 라운드 추가
      </Link>
      {/* 오늘 기록 — 행을 누르면 SCR-02e 수정·삭제 (ui-design §4.4, FR-003) */}
      <h2 className={s.todayTitle}>오늘 {formatDateLabel(today)}</h2>
      {day.data && day.data.length > 0 ? (
        <ul className={s.roundList}>
          {day.data.map((round) => (
            <li key={round.id}>
              <Link to={roundPath(round.id)} className={s.roundRow}>
                <span className={s.roundSlot}>{round.slot}부</span>
                <span className={s.roundClub}>
                  {round.golfClub.name}
                  {round.golfClub.hidden && ' (숨김)'}
                </span>
                <span className={s.roundIncome}>{formatWon(round.income)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        day.isSuccess && <p className={s.empty}>오늘 기록이 없어요</p>
      )}
      <nav className={layout.links}>
        <Link to="/stats">통계</Link>
        <Link to="/settings">설정</Link>
      </nav>
    </main>
  );
}
