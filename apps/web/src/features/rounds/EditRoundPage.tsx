import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiRequestError } from '../../shared/api/errors';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { CALENDAR_PATH } from '../calendar/calendar';
import { useGolfClubs } from '../golf-clubs/api';
import { useRound } from './api';
import { formValuesFromRound, parseRoundId } from './round-form';
import { RoundForm } from './RoundForm';
import * as s from './rounds.css';

/**
 * SCR-02e 라운드 수정 — `/rounds/:id` (FR-003·005·008, ui-design §4.6)
 * 처음 값은 D2 그대로. 골프장 목록은 C1(+ 숨긴 골프장이면 그 1개).
 * 없거나 남의 라운드(404 ROUND_NOT_FOUND)면 "라운드를 찾을 수 없어요" (ui-design §1.3, AC-N003-1).
 */
export function EditRoundPage() {
  const params = useParams();
  const id = parseRoundId(params.id);
  const round = useRound(id);
  const clubs = useGolfClubs();
  /** 저장·삭제 중 404를 받음 — 다른 기기에서 지운 라운드 */
  const [gone, setGone] = useState(false);

  const notFound =
    id === null ||
    gone ||
    (round.error instanceof ApiRequestError && round.error.code === 'ROUND_NOT_FOUND');
  if (notFound) return <RoundNotFound />;
  if (round.isPending || clubs.isPending) return <LoadingPage />;
  if (round.isError || clubs.isError) {
    return (
      <main className={layout.page}>
        <h1 className={layout.title}>라운드 수정</h1>
        <p className={f.banner} role="alert">
          라운드를 불러오지 못했어요.
        </p>
        <button
          type="button"
          className={button.secondary}
          onClick={() => {
            if (round.isError) void round.refetch();
            if (clubs.isError) void clubs.refetch();
          }}
        >
          다시 불러오기
        </button>
      </main>
    );
  }
  return (
    <RoundForm
      // 다른 라운드로 옮겨 가거나 저장으로 D2가 바뀌면 폼을 새로 연다 — 저장 뒤 같은 라운드로 바로
      // 돌아와도 떠나는 중(빈 화면)인 이전 폼을 재사용하지 않게 (NewRoundPage 주석 참고)
      key={`${round.data.id}:${round.data.updatedAt}`}
      initial={formValuesFromRound(round.data)}
      clubs={clubs.data}
      original={round.data}
      onRoundNotFound={() => setGone(true)}
    />
  );
}

function LoadingPage() {
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>라운드 수정</h1>
      <p className={layout.muted}>불러오는 중…</p>
    </main>
  );
}

/** ui-design §1.3: [달력으로] */
function RoundNotFound() {
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>라운드를 찾을 수 없어요</h1>
      <p className={layout.muted}>이미 삭제한 라운드일 수 있어요.</p>
      <Link to={CALENDAR_PATH} replace className={s.homeLink}>
        달력으로
      </Link>
    </main>
  );
}
