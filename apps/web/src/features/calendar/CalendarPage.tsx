import { type MonthlyStatsDay, type Round, formatRoundCount } from '@caddy-haru/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ApiRequestError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { formatDateLabel, parseDateParam, todayInSeoul } from '../../shared/lib/date';
import { formatWon } from '../../shared/lib/money';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { TabBar } from '../../shared/ui/TabBar';
import { useGolfClubs } from '../golf-clubs/api';
import { useRoundsByDate } from '../rounds/api';
import { NEW_GOLF_CLUB_PATH, newRoundPath } from '../rounds/paths';
import { useMonthlyStats, useRoundsByMonth } from './api';
import {
  adjacentMonth,
  buildMonthGrid,
  calendarPath,
  formatManwon,
  formatMonthTitle,
  parseMonthParam,
} from './calendar';
import * as s from './calendar.css';
import { DaySheet } from './DaySheet';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
/** 좌우로 밀어 달 바꾸기 — 이만큼 넘게, 세로보다 가로로 더 밀었을 때만 (ui-design §4.8) */
const SWIPE_MIN_PX = 60;

/** 시트를 앱 안에서 열었으면 기록 항목을 하나 쌓았다 → 닫기 = 뒤로 (ADR-0009) */
interface SheetHistoryState {
  sheet?: boolean;
}

/**
 * SCR-03 달력 = 홈 · SCR-03d 날짜 시트 — ui-design §4.4·§4.8 (FR-010, FR-001 진입, UC-03·UC-01)
 * E1(날짜별·월 합계)과 D1(`month`, 시트 목록)을 동시에 부른다.
 * 주소: `/?month=YYYY-MM`, 시트 열림 = `&date=YYYY-MM-DD` (뒤로 가기 = 시트 닫기).
 * 아래에 늘 떠 있는 [＋ 라운드 추가](오늘) — 30초 흐름의 시작점 (AC-N001-3, ui-design §5)
 */
export function CalendarPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const today = todayInSeoul();
  const thisMonth = today.slice(0, 7);
  // T-U06: 잘못된 `month`는 이번 달로. 그 달이 아닌 `date`는 시트를 열지 않는다
  const month = parseMonthParam(params.get('month'), thisMonth);
  const rawDate = parseDateParam(params.get('date'));
  const sheetDate = rawDate?.startsWith(month) ? rawDate : null;

  const stats = useMonthlyStats(month);
  const rounds = useRoundsByMonth(month);
  // [＋ 라운드 추가]를 누르면 서버 요청 없이 폼이 채워지도록 C1·D1(오늘)을 미리 불러둔다 (ui-design §1.4)
  const clubs = useGolfClubs();
  useRoundsByDate(today);
  const noClubs = clubs.isSuccess && clubs.data.length === 0;

  const weeks = useMemo(() => buildMonthGrid(month), [month]);
  const dayTotals = useMemo(
    () => new Map((stats.data?.days ?? []).map((d) => [d.date, d])),
    [stats.data],
  );
  const prev = adjacentMonth(month, -1);
  const next = adjacentMonth(month, 1);
  const loaded = stats.isSuccess;

  // AC-010-2: 달을 바꾸면 주소만 바꾼다(replace — 뒤로 가기가 달마다 쌓이지 않게)
  const goMonth = (target: string | null) => {
    if (target && target !== month) void navigate(calendarPath(target), { replace: true });
  };

  /** 그날 D1 캐시가 없으면 달 목록에서 채워 둔다 → SCR-02가 서버를 기다리지 않고 부를 고른다 (AC-005-1·2) */
  const seedDay = (date: string) => {
    if (!rounds.data) return;
    const key = queryKeys.roundsByDate(date);
    if (queryClient.getQueryData(key) === undefined) {
      queryClient.setQueryData<Round[]>(
        key,
        rounds.data.filter((r) => r.playedOn === date),
      );
    }
  };

  const openDay = (date: string) => {
    if (dayTotals.has(date)) {
      // AC-010-3: 기록 있는 날 → 시트
      void navigate(calendarPath(month, date), {
        state: { sheet: true } satisfies SheetHistoryState,
      });
    } else {
      // AC-010-4: 빈 날 → 그 날짜로 라운드 추가
      seedDay(date);
      void navigate(newRoundPath(date));
    }
  };

  const closeSheet = () => {
    if ((location.state as SheetHistoryState | null)?.sheet) void navigate(-1);
    else void navigate(calendarPath(month), { replace: true });
  };

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    const touch = e.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    goMonth(dx < 0 ? next : prev);
  };

  const error = stats.error ?? rounds.error;
  const requestId = error instanceof ApiRequestError ? error.requestId : null;
  const cancelled = error instanceof ApiRequestError && error.kind === 'cancelled';

  return (
    <main className={`${layout.page} ${s.pageWithAddButton}`}>
      <div className={s.header}>
        <button
          type="button"
          className={s.navButton}
          aria-label="이전 달"
          disabled={!prev}
          onClick={() => goMonth(prev)}
        >
          ◀
        </button>
        {/* 제목을 누르면 이번 달로 */}
        <h1 className={s.monthHeading}>
          <button
            type="button"
            className={s.monthTitle}
            aria-label={`${formatMonthTitle(month)}, 이번 달로 이동`}
            onClick={() => goMonth(thisMonth)}
          >
            {formatMonthTitle(month)}
          </button>
        </h1>
        <button
          type="button"
          className={s.navButton}
          aria-label="다음 달"
          disabled={!next}
          onClick={() => goMonth(next)}
        >
          ▶
        </button>
      </div>
      <p className={s.summary} aria-live="polite">
        {stats.data
          ? `합계 ${formatWon(stats.data.summary.incomeTotal)} · ${formatRoundCount(stats.data.summary.roundHalfUnits)}라운드`
          : stats.isPending
            ? '불러오는 중…'
            : ''}
      </p>

      {/* AC-001-5: 골프장이 없으면 먼저 등록하도록 (ui-design §4.4) */}
      {noClubs && (
        <div className={`${f.infoBox} ${s.noClubs}`}>
          먼저 근무하는 골프장을 등록해 주세요
          <Link to={NEW_GOLF_CLUB_PATH} className={s.noClubsLink}>
            골프장 등록
          </Link>
        </div>
      )}

      {error && !cancelled && (
        <div className={f.banner} role="alert">
          불러오지 못했어요.
          {requestId && <span className={f.bannerNote}>오류 번호 {requestId}</span>}
          <button
            type="button"
            className={s.retry}
            onClick={() => {
              void stats.refetch();
              void rounds.refetch();
            }}
          >
            다시 시도
          </button>
        </div>
      )}

      <table
        className={s.grid}
        aria-label={`${formatMonthTitle(month)} 달력`}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={onTouchEnd}
      >
        <thead>
          <tr>
            {WEEKDAYS.map((w) => (
              <th key={w} scope="col" className={s.weekday}>
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((date, i) => (
                <td key={date ?? `empty-${i}`} className={s.cell}>
                  {date && (
                    <DayCell
                      date={date}
                      totals={dayTotals.get(date)}
                      isToday={date === today}
                      disabled={!loaded}
                      onPress={() => openDay(date)}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <DaySheet
        date={sheetDate}
        totals={sheetDate ? dayTotals.get(sheetDate) : undefined}
        rounds={
          sheetDate && rounds.data ? rounds.data.filter((r) => r.playedOn === sheetDate) : null
        }
        onClose={closeSheet}
        onAdd={(date) => seedDay(date)}
      />
      <Link to={newRoundPath(today)} className={s.addRound} data-add-round="">
        ＋ 라운드 추가
      </Link>
      <TabBar />
    </main>
  );
}

interface DayCellProps {
  date: string;
  totals: MonthlyStatsDay | undefined;
  isToday: boolean;
  /** E1을 받기 전에는 기록 있는 날인지 모르므로 누를 수 없다 */
  disabled: boolean;
  onPress: () => void;
}

/** 달력 칸 46×60 — 환산 라운드 수(AC-010-5) + 만 원 축약 금액(§1.2). 정확한 값은 읽기용 이름에 */
function DayCell({ date, totals, isToday, disabled, onPress }: DayCellProps) {
  const dayNumber = Number(date.slice(8));
  const label = totals
    ? `${formatDateLabel(date)}, ${formatRoundCount(totals.roundHalfUnits)}라운드, ${formatWon(totals.incomeTotal)}`
    : `${formatDateLabel(date)}, 기록 없음`;
  return (
    <button
      type="button"
      className={`${s.day} ${totals ? s.dayWithRounds : ''}`}
      aria-label={label}
      aria-current={isToday ? 'date' : undefined}
      disabled={disabled}
      onClick={onPress}
    >
      <span className={`${s.dayNumber} ${isToday ? s.today : ''}`}>{dayNumber}</span>
      {totals && (
        <>
          <span className={s.dayCount}>{formatRoundCount(totals.roundHalfUnits)}</span>
          <span className={s.dayIncome}>{formatManwon(totals.incomeTotal)}</span>
        </>
      )}
    </button>
  );
}
