import { type IncomeSummary, formatRoundCount } from '@caddy-haru/shared';
import { useNavigate, useSearchParams } from 'react-router';
import { ApiRequestError } from '../../shared/api/errors';
import { todayInSeoul } from '../../shared/lib/date';
import { formatWon } from '../../shared/lib/money';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { TabBar } from '../../shared/ui/TabBar';
import * as tabBar from '../../shared/ui/tab-bar.css';
import { useMonthlyStats } from '../calendar/api';
import { adjacentMonth, formatMonthTitle, parseMonthParam } from '../calendar/calendar';
import * as cal from '../calendar/calendar.css';
import { roundCountDetail, statsPath } from './stats';
import * as s from './stats.css';

/**
 * SCR-04 통계 — ui-design §4.9 (FR-011, UC-04). API: E1 `summary`만 (달력과 같은 캐시 키)
 * 주소: `/stats?month=YYYY-MM`. 연간 탭(Should FR-012·030·031)은 Must 구현 뒤 — 지금은 숨긴다.
 * 집계·평균(원 단위 반올림)은 서버가 계산한 값을 그대로 보여 준다 (AC-011-1~5, T-E19)
 */
export function StatsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const thisMonth = todayInSeoul().slice(0, 7);
  // T-U06: 잘못된 `month`는 이번 달로
  const month = parseMonthParam(params.get('month'), thisMonth);
  const stats = useMonthlyStats(month);
  const prev = adjacentMonth(month, -1);
  const next = adjacentMonth(month, 1);

  // 달을 바꾸면 주소만 바꾼다(replace — 뒤로 가기가 달마다 쌓이지 않게)
  const goMonth = (target: string | null) => {
    if (target && target !== month) void navigate(statsPath(target), { replace: true });
  };

  const error = stats.error;
  const requestId = error instanceof ApiRequestError ? error.requestId : null;
  const cancelled = error instanceof ApiRequestError && error.kind === 'cancelled';

  return (
    <main className={`${layout.page} ${tabBar.pageWithTabBar}`}>
      <h1 className={layout.title}>통계</h1>
      <div className={cal.header}>
        <button
          type="button"
          className={cal.navButton}
          aria-label="이전 달"
          disabled={!prev}
          onClick={() => goMonth(prev)}
        >
          ◀
        </button>
        <h2 className={cal.monthHeading}>
          <button
            type="button"
            className={cal.monthTitle}
            aria-label={`${formatMonthTitle(month)}, 이번 달로 이동`}
            onClick={() => goMonth(thisMonth)}
          >
            {formatMonthTitle(month)}
          </button>
        </h2>
        <button
          type="button"
          className={cal.navButton}
          aria-label="다음 달"
          disabled={!next}
          onClick={() => goMonth(next)}
        >
          ▶
        </button>
      </div>

      {error && !cancelled && (
        <div className={f.banner} role="alert">
          불러오지 못했어요.
          {requestId && <span className={f.bannerNote}>오류 번호 {requestId}</span>}
          <button type="button" className={cal.retry} onClick={() => void stats.refetch()}>
            다시 시도
          </button>
        </div>
      )}

      {stats.data ? (
        <SummaryView summary={stats.data.summary} />
      ) : (
        stats.isPending && <p className={s.loading}>불러오는 중…</p>
      )}
      <TabBar />
    </main>
  );
}

/** 총수입·항목별 합계·라운드 수·평균 — AC-011-1·2·3·5 */
function SummaryView({ summary }: { summary: IncomeSummary }) {
  const average = summary.averageIncomePerRound;
  return (
    <section aria-label="월 통계">
      <div className={s.totalBlock}>
        <p className={s.totalLabel}>총수입</p>
        <p className={s.totalValue} data-testid="income-total">
          {formatWon(summary.incomeTotal)}
        </p>
      </div>

      <dl className={s.breakdown}>
        <div className={s.breakdownRow}>
          <dt className={s.breakdownLabel}>캐디피</dt>
          <dd className={s.breakdownValue}>{formatWon(summary.caddyFeeTotal)}</dd>
        </div>
        {/* Q-024: 나인추가는 금액과 횟수를 따로 */}
        <div className={s.breakdownRow}>
          <dt className={s.breakdownLabel}>나인추가 ({summary.nineExtCountTotal}회)</dt>
          <dd className={s.breakdownValue}>{formatWon(summary.nineExtFeeTotal)}</dd>
        </div>
        <div className={s.breakdownRow}>
          <dt className={s.breakdownLabel}>오버피</dt>
          <dd className={s.breakdownValue}>{formatWon(summary.overFeeTotal)}</dd>
        </div>
      </dl>

      <dl className={s.cards}>
        <div className={s.card}>
          <dt className={s.cardLabel}>라운드 수</dt>
          <dd className={s.cardValue}>{formatRoundCount(summary.roundHalfUnits)}</dd>
          <dd className={s.cardNote}>{roundCountDetail(summary)}</dd>
        </div>
        <div className={s.card}>
          <dt className={s.cardLabel}>라운드당 평균</dt>
          {/* AC-011-2: 라운드가 없으면 "-" (0으로 나누지 않음) */}
          <dd className={s.cardValue} aria-label={average === null ? '없음' : undefined}>
            {average === null ? '-' : formatWon(average)}
          </dd>
        </div>
      </dl>

      <p className={s.footnote}>※ 나인추가 1회 = 0.5라운드로 셉니다.</p>
    </section>
  );
}
