import { type MonthlyStatsDay, type Round, formatRoundCount } from '@caddy-haru/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import { formatDateLabel } from '../../shared/lib/date';
import { formatAmount, formatWon } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import { newRoundPath, roundPath } from '../rounds/paths';
import { isDayFull } from './calendar';
import * as s from './calendar.css';

interface Props {
  /** 열린 날짜. null이면 닫힘 */
  date: string | null;
  /** E1의 그날 합계 — 정확한 금액 */
  totals: MonthlyStatsDay | undefined;
  /** D1(`month`)에서 그날 것만, 부 순서. 아직 받는 중이면 null */
  rounds: Round[] | null;
  /** [✕]·바깥 누르기·Esc·뒤로 가기 */
  onClose: () => void;
  /** [＋ 이 날 라운드 추가]로 넘어가기 직전 */
  onAdd: (date: string) => void;
}

/**
 * SCR-03d 날짜 상세 바텀 시트 — ui-design §4.8 (FR-010, AC-010-3, AC-005-4·5)
 * Radix Dialog(ADR-0009 개정: 끌어서 닫기 없음, 손잡이는 모양만).
 * 행을 누르면 SCR-02e(수정·삭제), 아래 버튼은 그 날짜로 SCR-02.
 */
export function DaySheet({ date, totals, rounds, onClose, onAdd }: Props) {
  return (
    <Dialog.Root open={date !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.sheetOverlay} />
        {date && (
          <Dialog.Content className={s.sheet} aria-describedby={undefined}>
            <div className={s.handle} aria-hidden="true" />
            <div className={s.sheetHeader}>
              <Dialog.Title className={s.sheetTitle}>{formatDateLabel(date)}</Dialog.Title>
              <Dialog.Close className={f.iconButton} aria-label="닫기">
                ✕
              </Dialog.Close>
            </div>
            <p className={s.sheetTotal}>
              {totals
                ? `${formatRoundCount(totals.roundHalfUnits)}라운드 · ${formatWon(totals.incomeTotal)}`
                : rounds
                  ? '기록이 없어요'
                  : ''}
            </p>
            {rounds === null ? (
              <p className={s.empty}>불러오는 중…</p>
            ) : (
              rounds.length > 0 && (
                <ul className={s.roundList}>
                  {rounds.map((round) => (
                    <li key={round.id}>
                      <RoundRow round={round} />
                    </li>
                  ))}
                </ul>
              )
            )}
            {rounds && <AddButton date={date} rounds={rounds} onAdd={onAdd} />}
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** 행 64px — 부·골프장·합계 + 캐디피·나인추가·오버피 (AC-010-3). 숨긴 골프장도 이름 그대로 (AC-004-4) */
function RoundRow({ round }: { round: Round }) {
  const details = [`캐디피 ${formatAmount(round.caddyFee)}`];
  if (round.nineExtCount > 0) {
    details.push(`나인추가 ${round.nineExtCount}회 ${formatAmount(round.nineExtFee)}`);
  }
  if (round.overFee > 0) details.push(`오버피 ${formatAmount(round.overFee)}`);
  return (
    <Link to={roundPath(round.id)} className={s.roundRow}>
      <span className={s.roundBody}>
        <span className={s.roundMain}>
          <span className={s.roundSlot}>{round.slot}부</span>
          <span className={s.roundClub}>
            {round.golfClub.name}
            {round.golfClub.hidden && ' (숨김)'}
          </span>
          <span className={s.roundIncome}>{formatWon(round.income)}</span>
        </span>
        <span className={s.roundDetail}>{details.join(' · ')}</span>
      </span>
      <span className={s.chevron} aria-hidden="true">
        ›
      </span>
    </Link>
  );
}

/** [＋ 이 날 라운드 추가] — 1·2·3부가 모두 있으면 비활성 + 안내 (AC-005-4) */
function AddButton({
  date,
  rounds,
  onAdd,
}: {
  date: string;
  rounds: Round[];
  onAdd: (date: string) => void;
}) {
  if (isDayFull(rounds)) {
    return (
      <>
        <button type="button" className={button.primary} disabled aria-describedby="day-full">
          ＋ 이 날 라운드 추가
        </button>
        <p id="day-full" className={s.fullNote}>
          1·2·3부가 모두 기록돼 있어요
        </p>
      </>
    );
  }
  return (
    <Link to={newRoundPath(date)} className={s.addLink} onClick={() => onAdd(date)}>
      ＋ 이 날 라운드 추가
    </Link>
  );
}
