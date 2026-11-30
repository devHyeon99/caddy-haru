import {
  ROUND_SLOTS,
  type GolfClub,
  type Round,
  type RoundGolfClub,
  type RoundSlot,
} from '@caddy-haru/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { useBlocker, useLocation, useNavigate } from 'react-router';
import { queryKeys } from '../../shared/api/query-keys';
import {
  DATE_INPUT_MAX,
  DATE_INPUT_MIN,
  formatDateLabel,
  parseDateParam,
} from '../../shared/lib/date';
import { displayAmountInput, formatWon, normalizeAmountInput } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import * as layout from '../../shared/ui/layout.css';
import { showToast } from '../../shared/ui/toast';
import { useDelayedFlag } from '../../shared/ui/use-delayed-flag';
import {
  applySavedRound,
  applyUpdatedRound,
  createRound,
  updateRound,
  useRoundsByDate,
} from './api';
import { DeleteRoundDialog } from './DeleteRoundDialog';
import {
  FIELD_ORDER,
  MESSAGES,
  NINE_EXT_COUNTS,
  firstFreeSlot,
  hasErrors,
  hasNineExtSlotConflict,
  isDirty,
  liveIncome,
  resetNineExtFee,
  toCreateRequest,
  toSaveErrorView,
  toUpdateRequest,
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
import { newRoundPath } from './paths';
import * as s from './rounds.css';

export const HOME_PATH = '/';

/** DLG-01은 주소에 넣지 않고 기록 항목만 하나 쌓는다 → 뒤로 가기 = 취소 (ADR-0009, ui-design §4.7) */
interface DialogHistoryState {
  deleteDialog?: boolean;
}

/**
 * 폼을 떠날 때 — 앱 안에서 들어왔으면 뒤로, 주소로 바로 들어왔으면 홈으로 replace.
 * `extraSteps`: DLG-01이 열려 있으면 그 기록 항목까지 함께 되돌린다(ADR-0009 "대화상자와 뒤로 가기").
 */
function useLeaveForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [enteredDirectly] = useState(() => location.key === 'default');
  return (extraSteps = 0) => {
    if (enteredDirectly) void navigate(HOME_PATH, { replace: true });
    else void navigate(-(1 + extraSteps));
  };
}

interface FormProps {
  initial: RoundFormValues;
  /** C1 — 보이는 골프장 */
  clubs: GolfClub[];
  /** SCR-02e: 고치는 라운드(D2). 없으면 SCR-02 추가 */
  original?: Round;
  /** SCR-02e: 저장·삭제가 404 ROUND_NOT_FOUND — "라운드를 찾을 수 없어요"로 */
  onRoundNotFound?: () => void;
}

/**
 * SCR-02 라운드 추가·SCR-02e 라운드 수정 폼 (ui-design §4.5·§4.6).
 * 수정은 레이아웃이 같고 차이만 있다: 처음 값 = D2, 이 라운드의 부는 고를 수 있음, 숨긴 골프장 "(숨김)", 바뀐 필드만 D4, [라운드 삭제] → DLG-01.
 */
export function RoundForm({ initial, clubs, original, onRoundNotFound }: FormProps) {
  const isEdit = original !== undefined;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const leave = useLeaveForm();
  const formId = useId();
  const id = (name: string) => `${formId}-${name}`;

  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<FormBanner | null>(null);
  const [leaving, setLeaving] = useState(false);
  /** 사용자가 부를 직접 골랐나 — 안 골랐으면 날짜를 바꿀 때 다시 자동 선택 (ui-design §4.5) */
  // 수정 화면은 저장된 부를 그대로 둔다 — 자동 선택하지 않음 (ui-design §4.6 "처음 값")
  const [slotTouched, setSlotTouched] = useState(isEdit);
  const leavingRef = useRef(false);

  const dialogOpen = (location.state as DialogHistoryState | null)?.deleteDialog === true;

  /**
   * 숨긴 골프장에 연결된 라운드면 C1 + 그 골프장 1개를 맨 아래 "(숨김)"으로 (AC-004-4, ui-design §4.6).
   * 다른 골프장으로 바꾸면 목록에서 사라져 다시 고를 수 없다.
   */
  const hiddenClub: RoundGolfClub | null =
    original && !clubs.some((c) => c.id === original.golfClub.id) ? original.golfClub : null;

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
  const used = usedSlots(roundsOfDay, original?.id);
  const slotsFull = day.isSuccess && used.size === ROUND_SLOTS.length;

  // 화면에 쓰는 값은 저장된 상태에서 끌어낸다(effect로 상태를 다시 쓰지 않음)
  // - 부를 직접 고르지 않았으면 그날 기록이 올 때마다 비어 있는 가장 빠른 부 (AC-005-1·2)
  // - C1을 다시 불러왔더니 고른 골프장이 없어졌으면(404·숨김) 선택을 비운다
  const current: RoundFormValues = {
    ...values,
    slot: !slotTouched && day.data ? firstFreeSlot(day.data) : values.slot,
    golfClubId:
      clubs.some((c) => c.id === values.golfClubId) ||
      (hiddenClub !== null && values.golfClubId === hiddenClub.id)
        ? values.golfClubId
        : null,
  };

  const dirty = isDirty(initial, current);
  // 뒤로 가기(입력값 바꾼 상태) → "입력한 내용을 버릴까요?" (ui-design §4.5)
  // 같은 주소 안의 이동(DLG-01 기록 항목을 쌓거나 되돌림)은 막지 않는다
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !leavingRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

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
    mutationFn: (): Promise<Round> => {
      if (!original) return createRound(toCreateRequest(current));
      return updateRound(original.id, toUpdateRequest(original, current)!);
    },
    onSuccess: (saved) => {
      leavingRef.current = true;
      setLeaving(true);
      if (original) {
        // AC-003-1: 달력·통계 합계가 다시 계산되도록 옛 날짜·새 날짜 캐시 모두
        applyUpdatedRound(queryClient, original, saved);
        showToast('수정했어요');
      } else {
        applySavedRound(queryClient, saved);
        showToast(`저장했어요 · ${formatDateLabel(saved.playedOn)} ${saved.slot}부`, {
          label: '같은 날 하나 더',
          to: newRoundPath(saved.playedOn),
        });
      }
      leave();
    },
    onError: (error) => {
      const view = toSaveErrorView(error);
      if (view.roundNotFound && onRoundNotFound) {
        leavingRef.current = true;
        onRoundNotFound();
        return;
      }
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
    // 수정인데 바뀐 것이 없으면 보내지 않고 돌아간다(빈 PATCH는 400)
    if (original && toUpdateRequest(original, current) === null) {
      leavingRef.current = true;
      leave();
      return;
    }
    save.mutate();
  };

  const openDeleteDialog = () => {
    void navigate(location.pathname + location.search, {
      state: { deleteDialog: true } satisfies DialogHistoryState,
    });
  };

  const onDeleted = () => {
    leavingRef.current = true;
    setLeaving(true);
    showToast('삭제했어요');
    leave(dialogOpen ? 1 : 0);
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
    (slotsFull ? MESSAGES.slotsFull : undefined);
  const describedBy = (...list: (string | false | undefined)[]) =>
    list.filter(Boolean).join(' ') || undefined;
  const nineExtDisabled = current.slot !== null && current.slot !== 1;

  return (
    <main className={layout.page}>
      <header className={f.topBar}>
        <button
          type="button"
          className={f.iconButton}
          aria-label="뒤로 가기"
          onClick={() => leave()}
        >
          ←
        </button>
        <h1 className={f.topTitle}>{isEdit ? '라운드 수정' : '라운드 추가'}</h1>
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
            {hiddenClub && current.golfClubId === hiddenClub.id && (
              <option value={hiddenClub.id}>{hiddenClub.name} (숨김)</option>
            )}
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

      {original && (
        <>
          {/* [저장]과 떨어뜨려 잘못 누르지 않게 (ui-design §4.6, SCR-05f와 같은 24px) */}
          <div className={s.deleteArea}>
            <button
              type="button"
              className={button.dangerOutline}
              disabled={pending}
              onClick={openDeleteDialog}
            >
              라운드 삭제
            </button>
          </div>
          <DeleteRoundDialog
            round={original}
            open={dialogOpen}
            onCancel={() => void navigate(-1)}
            onDeleted={onDeleted}
            onNotFound={() => {
              // 이미 없는 라운드(다른 기기에서 삭제 등) → 창 기록 항목을 되돌리고 "찾을 수 없어요"
              leavingRef.current = true;
              void navigate(-1);
              onRoundNotFound?.();
            }}
          />
        </>
      )}

      <DiscardDialog
        open={blocker.state === 'blocked'}
        isEdit={isEdit}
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
  isEdit,
  onKeep,
  onDiscard,
}: {
  open: boolean;
  isEdit: boolean;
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
            {isEdit ? '고친 내용은 저장되지 않아요.' : '저장하지 않은 라운드는 남지 않아요.'}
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
