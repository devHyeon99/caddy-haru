import { ROUND_SLOTS, type GolfClub, type Round, type RoundSlot } from '@caddy-haru/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Navigate, useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router';
import { queryKeys } from '../../shared/api/query-keys';
import {
  DATE_INPUT_MAX,
  DATE_INPUT_MIN,
  formatDateLabel,
  parseDateParam,
  todayInSeoul,
} from '../../shared/lib/date';
import { displayAmountInput, formatWon, normalizeAmountInput } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { showToast } from '../../shared/ui/toast';
import { useDelayedFlag } from '../../shared/ui/use-delayed-flag';
import { useGolfClubs } from '../golf-clubs/api';
import { applySavedRound, createRound, useRoundsByDate } from './api';
import {
  FIELD_ORDER,
  MESSAGES,
  NINE_EXT_COUNTS,
  firstFreeSlot,
  hasErrors,
  hasNineExtSlotConflict,
  initialRoundValues,
  isDirty,
  liveIncome,
  resetNineExtFee,
  toCreateRequest,
  toSaveErrorView,
  usedSlots,
  validateRoundForm,
  withCaddyFee,
  withGolfClub,
  withNineExtCount,
  withNineExtFee,
  type FieldErrors,
  type FormBanner,
  type NineExtCount,
  type RoundField,
  type RoundFormValues,
} from './round-form';
import { NEW_GOLF_CLUB_PATH, newRoundPath, type GolfClubFirstState } from './paths';
import * as s from './rounds.css';

export const HOME_PATH = '/';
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

/** 폼을 떠날 때 — 앱 안에서 들어왔으면 뒤로, 주소로 바로 들어왔으면 홈으로 replace */
function useLeaveForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [enteredDirectly] = useState(() => location.key === 'default');
  return () => {
    if (enteredDirectly) void navigate(HOME_PATH, { replace: true });
    else void navigate(-1);
  };
}

interface FormProps {
  initial: RoundFormValues;
  clubs: GolfClub[];
}

function RoundForm({ initial, clubs }: FormProps) {
  const queryClient = useQueryClient();
  const leave = useLeaveForm();
  const formId = useId();
  const id = (name: string) => `${formId}-${name}`;

  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<FormBanner | null>(null);
  const [leaving, setLeaving] = useState(false);
  /** 사용자가 부를 직접 골랐나 — 안 골랐으면 날짜를 바꿀 때 다시 자동 선택 (ui-design §4.5) */
  const [slotTouched, setSlotTouched] = useState(false);
  const leavingRef = useRef(false);

  const refs: Record<RoundField, RefObject<HTMLElement | null>> = {
    playedOn: useRef<HTMLInputElement>(null),
    slot: useRef<HTMLDivElement>(null),
    golfClubId: useRef<HTMLSelectElement>(null),
    caddyFee: useRef<HTMLInputElement>(null),
    overFee: useRef<HTMLInputElement>(null),
    nineExtCount: useRef<HTMLDivElement>(null),
    nineExtFee: useRef<HTMLInputElement>(null),
  };

  // 그날 기록 — 날짜를 바꿀 때마다 (AC-005-1·2·4)
  const validDate = parseDateParam(values.playedOn);
  const day = useRoundsByDate(validDate);
  const roundsOfDay: Round[] = day.data ?? [];
  const used = usedSlots(roundsOfDay);
  const slotsFull = day.isSuccess && used.size === ROUND_SLOTS.length;

  // 화면에 쓰는 값은 저장된 상태에서 끌어낸다(effect로 상태를 다시 쓰지 않음)
  // - 부를 직접 고르지 않았으면 그날 기록이 올 때마다 비어 있는 가장 빠른 부 (AC-005-1·2)
  // - C1을 다시 불러왔더니 고른 골프장이 없어졌으면(404·숨김) 선택을 비운다
  const current: RoundFormValues = {
    ...values,
    slot: !slotTouched && day.data ? firstFreeSlot(day.data) : values.slot,
    golfClubId: clubs.some((c) => c.id === values.golfClubId) ? values.golfClubId : null,
  };

  const dirty = isDirty(initial, current);
  // 뒤로 가기(입력값 바꾼 상태) → "입력한 내용을 버릴까요?" (ui-design §4.5)
  const blocker = useBlocker(() => dirty && !leavingRef.current);

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field] !== undefined);
    if (!first) return;
    const el = refs[first].current;
    const target =
      el instanceof HTMLDivElement
        ? (el.querySelector<HTMLElement>('button:not(:disabled)') ?? el)
        : el;
    target?.focus();
  };

  const save = useMutation({
    mutationFn: () => createRound(toCreateRequest(current)),
    onSuccess: (saved) => {
      leavingRef.current = true;
      setLeaving(true);
      applySavedRound(queryClient, saved);
      showToast(`저장했어요 · ${formatDateLabel(saved.playedOn)} ${saved.slot}부`, {
        label: '같은 날 하나 더',
        to: newRoundPath(saved.playedOn),
      });
      leave();
    },
    onError: (error) => {
      const view = toSaveErrorView(error);
      setErrors(view.fields);
      setBanner(view.banner);
      if (view.refetchRoundsOfDay && validDate) {
        // 고른 부를 몰래 바꾸지 않는다 — 다시 불러와도 오류 문구와 함께 그대로 둔다
        setValues(current);
        setSlotTouched(true);
        void queryClient.invalidateQueries({ queryKey: queryKeys.roundsByDate(validDate) });
      }
      if (view.refetchGolfClubs) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.golfClubs() });
      }
      focusFirstError(view.fields);
    },
  });
  const pending = save.isPending;
  const showSpinner = useDelayedFlag(pending);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || slotsFull) return;
    // 서버와 같은 규칙으로 먼저 검사 — 여러 칸이면 모두 표시하고 첫 칸으로 (AC-001-2)
    const fieldErrors = validateRoundForm(current, slotsFull);
    setErrors(fieldErrors);
    setBanner(null);
    if (hasErrors(fieldErrors)) {
      focusFirstError(fieldErrors);
      return;
    }
    save.mutate();
  };

  /** 값을 바꾸면 그 칸(들)의 오류를 지운다 */
  const update = (next: RoundFormValues, ...fields: RoundField[]) => {
    setValues(next);
    if (fields.some((field) => errors[field])) {
      setErrors((prev) => {
        const copy = { ...prev };
        for (const field of fields) delete copy[field];
        return copy;
      });
    }
  };

  if (leaving) return null;

  // AC-008-7: 2·3부인데 나인추가가 있으면 부 칸에 바로 알린다(저장도 막힘)
  const slotError =
    errors.slot ??
    (hasNineExtSlotConflict(current) ? MESSAGES.nineExtSlot1Only : undefined) ??
    (slotsFull && current.slot === null ? MESSAGES.slotsFull : undefined);
  const describedBy = (...list: (string | false | undefined)[]) =>
    list.filter(Boolean).join(' ') || undefined;
  const nineExtDisabled = current.slot !== null && current.slot !== 1;

  return (
    <main className={layout.page}>
      <header className={f.topBar}>
        <button type="button" className={f.iconButton} aria-label="뒤로 가기" onClick={leave}>
          ←
        </button>
        <h1 className={f.topTitle}>라운드 추가</h1>
        {/* 키보드가 올라와도 보이는 저장 (ui-design §4.5 "저장 버튼이 두 곳") */}
        <button
          type="submit"
          form={formId}
          className={f.textButton}
          disabled={pending || slotsFull}
        >
          저장
        </button>
      </header>

      {banner && (
        <p className={f.banner} role="alert">
          {banner.message}
          {banner.requestId && <span className={f.bannerNote}>오류 번호 {banner.requestId}</span>}
        </p>
      )}

      <form id={formId} className={f.form} onSubmit={onSubmit} noValidate>
        <div className={s.dateSlotRow}>
          {/* 날짜 */}
          <div className={f.field}>
            <label htmlFor={id('date')} className={f.label}>
              날짜
            </label>
            <div className={s.dateBox} data-invalid={errors.playedOn ? true : undefined}>
              <span aria-hidden="true">{validDate ? formatDateLabel(validDate) : '날짜 선택'}</span>
              <span className={s.caret} aria-hidden="true">
                ▾
              </span>
              <input
                ref={refs.playedOn as RefObject<HTMLInputElement>}
                id={id('date')}
                className={s.dateNative}
                type="date"
                min={DATE_INPUT_MIN}
                max={DATE_INPUT_MAX}
                value={current.playedOn}
                onChange={(e) =>
                  update({ ...current, playedOn: e.target.value }, 'playedOn', 'slot')
                }
                aria-invalid={errors.playedOn ? true : undefined}
                aria-describedby={describedBy(!!errors.playedOn && id('date-error'))}
              />
            </div>
          </div>

          {/* 부 (FR-005) */}
          <div className={f.field}>
            <span id={id('slot-label')} className={f.label}>
              부
            </span>
            <div
              ref={refs.slot as RefObject<HTMLDivElement>}
              role="radiogroup"
              aria-labelledby={id('slot-label')}
              aria-invalid={slotError ? true : undefined}
              aria-describedby={describedBy(!!slotError && id('slot-error'))}
              className={s.segment}
            >
              {ROUND_SLOTS.map((slot: RoundSlot) => {
                const isUsed = used.has(slot) && current.slot !== slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    role="radio"
                    className={s.segmentButton}
                    aria-checked={current.slot === slot}
                    aria-label={isUsed ? `${slot}부 (기록 있음)` : `${slot}부`}
                    disabled={isUsed}
                    onClick={() => {
                      setSlotTouched(true);
                      update({ ...current, slot }, 'slot');
                    }}
                  >
                    {slot}부{isUsed && <span className={s.usedDot} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        {(errors.playedOn || slotError) && (
          <div className={f.field}>
            {errors.playedOn && (
              <p id={id('date-error')} className={f.fieldError}>
                {errors.playedOn}
              </p>
            )}
            {slotError && (
              <p id={id('slot-error')} className={f.fieldError}>
                {slotError}
                {hasNineExtSlotConflict(current) && (
                  <>
                    <br />
                    (1부로 돌리거나 나인추가를 &lsquo;없음&rsquo;으로)
                  </>
                )}
              </p>
            )}
          </div>
        )}

        {/* 골프장 (AC-004-3, AC-006-1·2) */}
        <div className={f.field}>
          <label htmlFor={id('club')} className={f.label}>
            골프장
          </label>
          <select
            ref={refs.golfClubId as RefObject<HTMLSelectElement>}
            id={id('club')}
            className={s.select}
            value={current.golfClubId ?? ''}
            onChange={(e) => {
              const club = clubs.find((c) => c.id === Number(e.target.value));
              if (club) update(withGolfClub(current, club), 'golfClubId', 'caddyFee', 'nineExtFee');
            }}
            aria-invalid={errors.golfClubId ? true : undefined}
            aria-describedby={describedBy(!!errors.golfClubId && id('club-error'))}
          >
            {current.golfClubId === null && (
              <option value="" disabled>
                골프장을 선택하세요
              </option>
            )}
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
          {errors.golfClubId && (
            <p id={id('club-error')} className={f.fieldError}>
              {errors.golfClubId}
            </p>
          )}
        </div>

        {/* 캐디피 (AC-001-3, AC-006-3) */}
        <AmountField
          inputRef={refs.caddyFee as RefObject<HTMLInputElement>}
          id={id('caddy')}
          label="캐디피"
          value={current.caddyFee}
          error={errors.caddyFee}
          onChange={(digits) => update(withCaddyFee(current, digits), 'caddyFee', 'nineExtFee')}
        />

        {/* 오버피 (AC-002-1·3) — 누르면 전체 선택돼 바로 덮어쓴다 (ui-design §5) */}
        <AmountField
          inputRef={refs.overFee as RefObject<HTMLInputElement>}
          id={id('over')}
          label="오버피"
          optional
          value={current.overFee}
          error={errors.overFee}
          selectOnFocus
          onChange={(digits) => update({ ...current, overFee: digits }, 'overFee')}
        />

        {/* 나인추가 (FR-008) */}
        <div className={f.field}>
          <span id={id('nine-label')} className={f.label}>
            나인추가 <span className={s.optional}>(1부만)</span>
          </span>
          <div
            ref={refs.nineExtCount as RefObject<HTMLDivElement>}
            role="radiogroup"
            aria-labelledby={id('nine-label')}
            aria-describedby={describedBy(nineExtDisabled && id('nine-hint'))}
            className={s.segment}
          >
            {NINE_EXT_COUNTS.map((count: NineExtCount) => (
              <button
                key={count}
                type="button"
                role="radio"
                className={s.segmentButton}
                aria-checked={current.nineExtCount === count}
                // 2·3부: [1회][2회]는 막고 [없음]은 열어 둔다 — 나인추가를 지울 수 있게 (AC-008-6·7)
                disabled={nineExtDisabled && count !== 0}
                onClick={() =>
                  update(withNineExtCount(current, count), 'nineExtCount', 'nineExtFee', 'slot')
                }
              >
                {count === 0 ? '없음' : `${count}회`}
              </button>
            ))}
          </div>
          {nineExtDisabled && (
            <p id={id('nine-hint')} className={f.hint}>
              나인추가는 1부에만 기록할 수 있어요.
            </p>
          )}
        </div>

        {current.nineExtCount >= 1 && (
          <div className={f.field}>
            <AmountField
              inputRef={refs.nineExtFee as RefObject<HTMLInputElement>}
              id={id('nine-fee')}
              label="나인추가 금액"
              badge={current.nineExtFeeManual ? '✎ 직접 입력함' : undefined}
              hint={
                current.nineExtFeeManual
                  ? undefined
                  : `자동 계산: 캐디피의 절반 × ${current.nineExtCount}회`
              }
              value={current.nineExtFee}
              error={errors.nineExtFee}
              onChange={(digits) => update(withNineExtFee(current, digits), 'nineExtFee')}
            />
            {current.nineExtFeeManual && (
              <button
                type="button"
                className={s.linkButton}
                onClick={() => update(resetNineExtFee(current), 'nineExtFee')}
              >
                자동 계산으로 되돌리기
              </button>
            )}
          </div>
        )}

        <div className={s.incomeBox} aria-live="polite">
          <span>이 라운드 수입</span>
          <span className={s.incomeValue}>{formatWon(liveIncome(current))}</span>
        </div>

        <div className={f.actions}>
          <button type="submit" className={button.primary} disabled={pending || slotsFull}>
            {showSpinner && <span className={f.spinner} aria-hidden="true" />}
            저장
          </button>
        </div>
      </form>

      <DiscardDialog
        open={blocker.state === 'blocked'}
        onKeep={() => blocker.reset?.()}
        onDiscard={() => {
          leavingRef.current = true;
          blocker.proceed?.();
        }}
      />
    </main>
  );
}

interface AmountFieldProps {
  inputRef: RefObject<HTMLInputElement>;
  id: string;
  label: string;
  value: string;
  error: string | undefined;
  onChange: (digits: string) => void;
  optional?: boolean;
  badge?: string;
  hint?: string;
  selectOnFocus?: boolean;
}

/** 금액 입력 — 숫자 키패드, 천 단위 쉼표, 뒤에 "원" (ui-design §1.2, NFR-005) */
function AmountField(props: AmountFieldProps) {
  const { inputRef, id, label, value, error, onChange, optional, badge, hint, selectOnFocus } =
    props;
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');
  return (
    <div className={f.field}>
      <div className={s.labelRow}>
        <label htmlFor={id} className={f.label}>
          {label} {optional && <span className={s.optional}>(선택)</span>}
        </label>
        {badge && <span className={s.manualBadge}>{badge}</span>}
      </div>
      <div className={f.amountWrap}>
        <input
          ref={inputRef}
          id={id}
          className={f.amountInput}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0"
          value={displayAmountInput(value)}
          onChange={(e) => onChange(normalizeAmountInput(e.target.value))}
          onFocus={selectOnFocus ? (e) => e.currentTarget.select() : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
        />
        <span className={f.amountUnit} aria-hidden="true">
          원
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className={f.fieldError}>
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className={f.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** "입력한 내용을 버릴까요?" — 뒤로 가기 = [계속 입력] (ADR-0009 "대화상자와 뒤로 가기") */
function DiscardDialog({
  open,
  onKeep,
  onDiscard,
}: {
  open: boolean;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const keepRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onKeep()}>
      <Dialog.Portal>
        <Dialog.Overlay className={f.dialogOverlay} />
        <Dialog.Content
          className={f.dialogCard}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            keepRef.current?.focus();
          }}
        >
          <Dialog.Title className={f.dialogTitle}>입력한 내용을 버릴까요?</Dialog.Title>
          <Dialog.Description className={f.dialogText}>
            저장하지 않은 라운드는 남지 않아요.
          </Dialog.Description>
          <div className={f.dialogActions}>
            <button ref={keepRef} type="button" className={button.secondary} onClick={onKeep}>
              계속 입력
            </button>
            <button type="button" className={button.primary} onClick={onDiscard}>
              버리기
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
