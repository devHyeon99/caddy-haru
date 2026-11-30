import type { DeleteGolfClubResponse, GolfClub } from '@caddy-haru/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { queryKeys } from '../../shared/api/query-keys';
import { displayAmountInput, normalizeAmountInput } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
import * as layout from '../../shared/ui/layout.css';
import { showToast } from '../../shared/ui/toast';
import { useDelayedFlag } from '../../shared/ui/use-delayed-flag';
import {
  applyDeletedGolfClub,
  applySavedGolfClub,
  createGolfClub,
  updateGolfClub,
  useGolfClubs,
} from './api';
import { newRoundPath, type GolfClubFirstState } from '../rounds/paths';
import { DeleteGolfClubDialog } from './DeleteGolfClubDialog';
import {
  deleteResultMessage,
  FIELD_ORDER,
  formValuesFrom,
  hasErrors,
  parseGolfClubId,
  toCreateRequest,
  toSaveErrorView,
  toUpdateRequest,
  validateGolfClubForm,
  type FieldErrors,
  type FormBanner,
  type GolfClubField,
  type GolfClubFormValues,
} from './golf-club-form';
import * as s from './golf-clubs.css';

export const SETTINGS_PATH = '/settings';

interface DialogHistoryState {
  deleteDialog?: boolean;
}

/**
 * 폼을 떠날 때 — 설정에서 들어왔으면 뒤로(기록을 쌓지 않게), 주소로 바로 들어왔으면 설정으로 replace.
 * `extraSteps`: DLG-02가 열려 있으면 그 기록 항목까지 함께 되돌린다(ADR-0009 "대화상자와 뒤로 가기").
 */
function useLeaveForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [enteredDirectly] = useState(() => location.key === 'default');
  return (extraSteps = 0) => {
    if (enteredDirectly) void navigate(SETTINGS_PATH, { replace: true });
    else void navigate(-(1 + extraSteps));
  };
}

/** SCR-05f 골프장 추가 — `/settings/golf-clubs/new` (FR-004, FR-006) */
export function NewGolfClubPage() {
  const clubs = useGolfClubs();
  const location = useLocation();
  // AC-001-5: 라운드 추가에서 골프장이 없어 넘어왔으면, 저장 뒤 그 날짜로 SCR-02에 돌아간다
  const [afterSaveRoundDate] = useState(
    () => (location.state as GolfClubFirstState | null)?.afterSaveRoundDate,
  );
  if (clubs.isPending) return <LoadingPage title="골프장 추가" />;
  // 첫 골프장이면 "기본 골프장" 스위치를 켠 채로 시작 (ui-design §4.10, §3.2)
  const isFirst = clubs.isSuccess && clubs.data.length === 0;
  return (
    <GolfClubForm
      mode="new"
      initial={{ name: '', fee: '', isDefault: isFirst }}
      club={null}
      onNotFound={() => {}}
      afterSaveRoundDate={afterSaveRoundDate}
    />
  );
}

/**
 * SCR-05f 골프장 수정 — `/settings/golf-clubs/:id` (FR-004, FR-006, FR-007)
 * 단건 API가 없으므로 C1 캐시로 그린다. 캐시에 없는 ID면 C1을 한 번 다시 불러오고, 그래도 없으면 "찾을 수 없어요"(ui-design §2).
 */
export function EditGolfClubPage() {
  const params = useParams();
  const id = parseGolfClubId(params.id);
  const clubs = useGolfClubs();
  const queryClient = useQueryClient();
  const recheckStarted = useRef(false);
  const [recheckDone, setRecheckDone] = useState(false);
  const club = id === null ? undefined : clubs.data?.find((c) => c.id === id);
  const { refetch } = clubs;

  useEffect(() => {
    if (id === null || !clubs.isSuccess || club || recheckStarted.current) return;
    recheckStarted.current = true;
    void refetch().finally(() => setRecheckDone(true));
  }, [id, clubs.isSuccess, club, refetch]);

  if (club) {
    return (
      <GolfClubForm
        key={club.id}
        mode="edit"
        initial={formValuesFrom(club)}
        club={club}
        onNotFound={() => {
          // 다른 기기에서 지웠거나 숨김 → C1을 다시 받아 "찾을 수 없어요"로
          recheckStarted.current = true;
          setRecheckDone(true);
          void queryClient.invalidateQueries({ queryKey: queryKeys.golfClubs() });
        }}
      />
    );
  }
  const stillLooking = id !== null && (clubs.isPending || (clubs.isSuccess && !recheckDone));
  if (stillLooking) return <LoadingPage title="골프장 수정" />;
  if (clubs.isError && id !== null) {
    return (
      <main className={layout.page}>
        <p className={s.banner} role="alert">
          골프장 목록을 불러오지 못했어요.
        </p>
        <button type="button" className={button.secondary} onClick={() => void refetch()}>
          다시 불러오기
        </button>
      </main>
    );
  }
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>골프장을 찾을 수 없어요</h1>
      <p className={layout.muted}>이미 삭제했거나 숨긴 골프장일 수 있어요.</p>
      <Link to={SETTINGS_PATH} replace className={s.addLink}>
        설정으로
      </Link>
    </main>
  );
}

function LoadingPage({ title }: { title: string }) {
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>{title}</h1>
      <p className={layout.muted}>불러오는 중…</p>
    </main>
  );
}

interface FormProps {
  mode: 'new' | 'edit';
  initial: GolfClubFormValues;
  club: GolfClub | null;
  onNotFound: () => void;
  /** 라운드 추가에서 넘어왔을 때(AC-001-5) — 저장하면 이 날짜로 SCR-02 */
  afterSaveRoundDate?: string;
}

function GolfClubForm({ mode, initial, club, onNotFound, afterSaveRoundDate }: FormProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const leave = useLeaveForm();
  const formId = useId();
  const ids = {
    name: `${formId}-name`,
    nameError: `${formId}-name-error`,
    fee: `${formId}-fee`,
    feeHint: `${formId}-fee-hint`,
    feeError: `${formId}-fee-error`,
    defaultLabel: `${formId}-default-label`,
    defaultHint: `${formId}-default-hint`,
    defaultError: `${formId}-default-error`,
  };
  const nameRef = useRef<HTMLInputElement>(null);
  const feeRef = useRef<HTMLInputElement>(null);
  const defaultRef = useRef<HTMLButtonElement>(null);

  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<FormBanner | null>(null);
  const [leaving, setLeaving] = useState(false);

  const dialogOpen = (location.state as DialogHistoryState | null)?.deleteDialog === true;
  const dialogOpenRef = useRef(dialogOpen);
  dialogOpenRef.current = dialogOpen;

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((f) => fieldErrors[f] !== undefined);
    const target = { name: nameRef, defaultCaddyFee: feeRef, isDefault: defaultRef }[
      first ?? 'name'
    ];
    if (first) target.current?.focus();
  };

  const save = useMutation({
    mutationFn: (): Promise<GolfClub> => {
      if (mode === 'new') return createGolfClub(toCreateRequest(values));
      return updateGolfClub(club!.id, toUpdateRequest(club!, values)!);
    },
    onSuccess: (saved) => {
      setLeaving(true);
      applySavedGolfClub(queryClient, saved);
      showToast(mode === 'new' ? '골프장을 추가했어요.' : '저장했어요.');
      if (afterSaveRoundDate) void navigate(newRoundPath(afterSaveRoundDate), { replace: true });
      else leave();
    },
    onError: (error) => {
      const view = toSaveErrorView(error);
      if (view.notFound) {
        onNotFound();
        return;
      }
      setErrors(view.fields);
      setBanner(view.banner);
      focusFirstError(view.fields);
    },
  });
  const pending = save.isPending;
  const showSpinner = useDelayedFlag(pending);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    // 서버와 같은 규칙으로 먼저 검사 — 여러 칸이면 모두 표시하고 첫 칸으로 (ui-design §1.2)
    const fieldErrors = validateGolfClubForm(values);
    setErrors(fieldErrors);
    setBanner(null);
    if (hasErrors(fieldErrors)) {
      focusFirstError(fieldErrors);
      return;
    }
    // 수정인데 바뀐 것이 없으면 보내지 않는다(빈 PATCH는 400)
    if (mode === 'edit' && club && toUpdateRequest(club, values) === null) {
      leave();
      return;
    }
    save.mutate();
  };

  const setField = <K extends keyof GolfClubFormValues>(
    key: K,
    value: GolfClubFormValues[K],
    field: GolfClubField,
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const openDeleteDialog = () => {
    // 대화상자는 주소에 넣지 않고 기록 항목만 하나 쌓는다 → 뒤로 가기 = 취소 (ADR-0009)
    void navigate(location.pathname + location.search, {
      state: { deleteDialog: true } satisfies DialogHistoryState,
    });
  };

  const onDeleted = (response: DeleteGolfClubResponse) => {
    setLeaving(true);
    applyDeletedGolfClub(queryClient, response.id);
    // AC-004-4·5·6: 숨김이면 지난 기록에는 이름이 남는다는 것을 알린다
    showToast(deleteResultMessage(response.result, club?.isDefault ?? false));
    leave(dialogOpenRef.current ? 1 : 0);
  };

  if (leaving) return null;

  const title = mode === 'new' ? '골프장 추가' : '골프장 수정';
  const describedBy = (...list: (string | false)[]) => list.filter(Boolean).join(' ') || undefined;

  return (
    <main className={layout.page}>
      <header className={s.topBar}>
        <button
          type="button"
          className={s.iconButton}
          aria-label="뒤로 가기"
          onClick={() => leave()}
        >
          ←
        </button>
        <h1 className={s.topTitle}>{title}</h1>
        <button type="submit" form={formId} className={s.textButton} disabled={pending}>
          저장
        </button>
      </header>

      {afterSaveRoundDate && (
        <p className={s.infoBox} role="status">
          먼저 골프장을 등록해 주세요. 저장하면 라운드 추가로 이어져요.
        </p>
      )}

      {banner && (
        <p className={s.banner} role="alert">
          {banner.message}
          {banner.requestId && <span className={s.bannerNote}>오류 번호 {banner.requestId}</span>}
        </p>
      )}

      <form id={formId} className={s.form} onSubmit={onSubmit} noValidate>
        <div className={s.field}>
          <label htmlFor={ids.name} className={s.label}>
            골프장 이름
          </label>
          <input
            ref={nameRef}
            id={ids.name}
            className={s.input}
            type="text"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="예: 가나 CC"
            value={values.name}
            onChange={(e) => setField('name', e.target.value, 'name')}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy(!!errors.name && ids.nameError)}
          />
          {errors.name && (
            <p id={ids.nameError} className={s.fieldError}>
              {errors.name}
            </p>
          )}
        </div>

        <div className={s.field}>
          <label htmlFor={ids.fee} className={s.label}>
            기본 캐디피
          </label>
          <div className={s.amountWrap}>
            <input
              ref={feeRef}
              id={ids.fee}
              className={s.amountInput}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              value={displayAmountInput(values.fee)}
              onChange={(e) =>
                setField('fee', normalizeAmountInput(e.target.value), 'defaultCaddyFee')
              }
              aria-invalid={errors.defaultCaddyFee ? true : undefined}
              aria-describedby={describedBy(!!errors.defaultCaddyFee && ids.feeError, ids.feeHint)}
            />
            <span className={s.amountUnit} aria-hidden="true">
              원
            </span>
          </div>
          {errors.defaultCaddyFee && (
            <p id={ids.feeError} className={s.fieldError}>
              {errors.defaultCaddyFee}
            </p>
          )}
          <p id={ids.feeHint} className={s.hint}>
            라운드를 추가할 때 자동으로 채워져요.
            {mode === 'edit' && (
              <>
                <br />
                바꿔도 지난 기록은 그대로예요.
              </>
            )}
          </p>
        </div>

        <div className={s.field}>
          <button
            ref={defaultRef}
            type="button"
            role="switch"
            className={s.switchRow}
            aria-checked={values.isDefault}
            aria-labelledby={ids.defaultLabel}
            aria-describedby={describedBy(!!errors.isDefault && ids.defaultError, ids.defaultHint)}
            onClick={() => setField('isDefault', !values.isDefault, 'isDefault')}
          >
            <span id={ids.defaultLabel} className={s.switchLabel}>
              기본 골프장으로 지정
            </span>
            <span className={s.switchTrack} aria-hidden="true">
              <span className={s.switchThumb} />
            </span>
          </button>
          {errors.isDefault && (
            <p id={ids.defaultError} className={s.fieldError}>
              {errors.isDefault}
            </p>
          )}
          <p id={ids.defaultHint} className={s.hint}>
            라운드 추가 화면에 먼저 선택돼요. 기본 골프장은 하나뿐이에요.
          </p>
        </div>

        <div className={s.actions}>
          <button type="submit" className={button.primary} disabled={pending}>
            {showSpinner && <span className={s.spinner} aria-hidden="true" />}
            저장
          </button>
          {mode === 'edit' && (
            <div className={s.deleteSection}>
              <button
                type="button"
                className={s.dangerButton}
                disabled={pending}
                onClick={openDeleteDialog}
              >
                골프장 삭제
              </button>
            </div>
          )}
        </div>
      </form>

      {club && (
        <DeleteGolfClubDialog
          club={club}
          open={dialogOpen}
          onCancel={() => void navigate(-1)}
          onDeleted={onDeleted}
          onNotFound={() => {
            void navigate(-1);
            onNotFound();
          }}
        />
      )}
    </main>
  );
}
