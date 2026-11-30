import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { parseDateParam, todayInSeoul } from '../../shared/lib/date';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { useGolfClubs } from '../golf-clubs/api';
import { useRoundsByDate } from './api';
import { initialRoundValues } from './round-form';
import { NEW_GOLF_CLUB_PATH, type GolfClubFirstState } from './paths';
import { RoundForm } from './RoundForm';

export { HOME_PATH } from './RoundForm';
/**
 * SCR-02 라운드 추가 — `/rounds/new?date=YYYY-MM-DD` (FR-001·002·005·006·008, ui-design §4.5)
 * 홈이 C1·D1(오늘)을 미리 불러두므로 보통은 서버 요청 없이 바로 그린다(§1.4, AC-N001-3).
 */
export function NewRoundPage() {
  const [params] = useSearchParams();
  const [initialDate] = useState(() => parseDateParam(params.get('date')) ?? todayInSeoul());
  const clubs = useGolfClubs();
  const day = useRoundsByDate(initialDate);

  if (clubs.isPending || day.isPending) return <LoadingPage />;
  if (clubs.isError) {
    return (
      <main className={layout.page}>
        <p className={f.banner} role="alert">
          골프장 목록을 불러오지 못했어요.
        </p>
        <button type="button" className={button.secondary} onClick={() => void clubs.refetch()}>
          다시 불러오기
        </button>
      </main>
    );
  }
  // AC-001-5: 골프장이 하나도 없으면 골프장 추가로 (저장하면 이 날짜로 돌아온다)
  if (clubs.data.length === 0) {
    return (
      <Navigate
        to={NEW_GOLF_CLUB_PATH}
        replace
        state={{ afterSaveRoundDate: initialDate } satisfies GolfClubFirstState}
      />
    );
  }
  // 그날 기록을 못 불러왔으면 빈 것으로 보고 연다 — 겹치면 서버가 409로 막는다 (AC-005-3)
  const roundsOfDay = day.data ?? [];
  return (
    <RoundForm
      initial={initialRoundValues(initialDate, clubs.data, roundsOfDay)}
      clubs={clubs.data}
    />
  );
}

function LoadingPage() {
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>라운드 추가</h1>
      <p className={layout.muted}>불러오는 중…</p>
    </main>
  );
}
