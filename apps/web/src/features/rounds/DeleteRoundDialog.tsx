import type { Round } from '@caddy-haru/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { formatDateLabel } from '../../shared/lib/date';
import { formatWon } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
import * as f from '../../shared/ui/form.css';
import { useDelayedFlag } from '../../shared/ui/use-delayed-flag';
import { applyDeletedRound, deleteRound } from './api';
import { toDeleteErrorView } from './round-form';
import * as s from './rounds.css';

interface Props {
  round: Round;
  open: boolean;
  /** [취소]·바깥 누르기·Esc·뒤로 가기 → 아무것도 바뀌지 않음 (AC-003-3) */
  onCancel: () => void;
  onDeleted: () => void;
  /** 404 — 이미 없는 라운드(다른 기기에서 삭제 등) */
  onNotFound: () => void;
}

/**
 * DLG-01 라운드 삭제 확인 창 — ui-design §4.7 (FR-003, AC-003-3·4, Q-020), ADR-0009
 * Radix Dialog: 바깥 누르기·Esc = 취소, 처음 포커스는 [취소].
 * [삭제]를 눌러야만 D5를 보낸다. 요청 중에는 두 버튼과 닫기를 막는다.
 */
export function DeleteRoundDialog({ round, open, onCancel, onDeleted, onNotFound }: Props) {
  const queryClient = useQueryClient();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const mutation = useMutation({
    mutationFn: () => deleteRound(round.id),
    onSuccess: () => {
      // AC-003-4: 그날·그 달·월 통계 캐시에서 빠지게
      applyDeletedRound(queryClient, round);
      onDeleted();
    },
    onError: (error) => {
      const view = toDeleteErrorView(error);
      if (view.notFound) {
        applyDeletedRound(queryClient, round);
        onNotFound();
      }
    },
  });
  const pending = mutation.isPending;
  const showSpinner = useDelayedFlag(pending);
  const errorView = open && mutation.error ? toDeleteErrorView(mutation.error) : null;
  const banner = errorView && !errorView.notFound ? errorView.banner : null;

  const cancel = () => {
    mutation.reset();
    onCancel();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && !pending && cancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={f.dialogOverlay} />
        <Dialog.Content
          className={f.dialogCard}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => pending && event.preventDefault()}
          onPointerDownOutside={(event) => pending && event.preventDefault()}
        >
          <Dialog.Title className={f.dialogTitle}>라운드를 삭제할까요?</Dialog.Title>
          <Dialog.Description asChild>
            <div className={f.dialogText}>
              <p className={s.dialogSummary}>
                {formatDateLabel(round.playedOn)} {round.slot}부 · {round.golfClub.name}
              </p>
              <p className={s.dialogSummary}>{formatWon(round.income)}</p>
              <p className={f.dialogText}>삭제하면 되돌릴 수 없어요.</p>
            </div>
          </Dialog.Description>
          {banner && (
            <p className={f.banner} role="alert">
              {banner.message}
              {banner.requestId && (
                <span className={f.bannerNote}>오류 번호 {banner.requestId}</span>
              )}
            </p>
          )}
          <div className={f.dialogActions}>
            <button
              ref={cancelRef}
              type="button"
              className={button.secondary}
              disabled={pending}
              onClick={cancel}
            >
              취소
            </button>
            <button
              type="button"
              className={button.danger}
              disabled={pending}
              onClick={() => mutation.mutate()}
            >
              {showSpinner && <span className={f.spinner} aria-hidden="true" />}
              삭제
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
