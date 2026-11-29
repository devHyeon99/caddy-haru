import type { DeleteGolfClubResponse, GolfClub } from '@caddy-haru/shared';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { ApiRequestError } from '../../shared/api/errors';
import * as button from '../../shared/ui/button.css';
import { useDelayedFlag } from '../../shared/ui/use-delayed-flag';
import { deleteGolfClub } from './api';
import type { FormBanner } from './golf-club-form';
import * as s from './golf-clubs.css';

interface Props {
  club: GolfClub;
  open: boolean;
  /** [취소]·바깥 누르기·Esc·뒤로 가기 → 아무것도 바뀌지 않음 (ui-design §4.7) */
  onCancel: () => void;
  onDeleted: (response: DeleteGolfClubResponse) => void;
  /** 404 — 이미 없는 골프장(다른 기기에서 삭제 등) */
  onNotFound: () => void;
}

/**
 * DLG-02 골프장 삭제 확인 창 — ui-design §4.7 (FR-004, AC-004-4·5·6), ADR-0009
 * Radix Dialog(AlertDialog 아님): 바깥 누르기·Esc = 취소, 처음 포커스는 [취소].
 * [삭제]를 눌러야만 C4를 보낸다. 요청 중에는 두 버튼과 닫기를 막는다.
 */
export function DeleteGolfClubDialog({ club, open, onCancel, onDeleted, onNotFound }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const mutation = useMutation({
    mutationFn: () => deleteGolfClub(club.id),
    onSuccess: onDeleted,
    onError: (error) => {
      if (error instanceof ApiRequestError && error.code === 'GOLF_CLUB_NOT_FOUND') onNotFound();
    },
  });
  const pending = mutation.isPending;
  const showSpinner = useDelayedFlag(pending);
  const banner = open ? toDeleteErrorBanner(mutation.error) : null;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) {
          mutation.reset();
          onCancel();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={s.dialogOverlay} />
        <Dialog.Content
          className={s.dialogCard}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => pending && event.preventDefault()}
          onPointerDownOutside={(event) => pending && event.preventDefault()}
        >
          <Dialog.Title className={s.dialogTitle}>‘{club.name}’을(를) 삭제할까요?</Dialog.Title>
          <Dialog.Description className={s.dialogText}>
            이 골프장으로 기록한 라운드가 있으면 목록에서만 숨기고, 지난 기록·통계에는 이름이 그대로
            남아요.
          </Dialog.Description>
          {banner && (
            <p className={s.banner} role="alert">
              {banner.message}
              {banner.requestId && (
                <span className={s.bannerNote}>오류 번호 {banner.requestId}</span>
              )}
            </p>
          )}
          <div className={s.dialogActions}>
            <button
              ref={cancelRef}
              type="button"
              className={button.secondary}
              disabled={pending}
              onClick={() => {
                mutation.reset();
                onCancel();
              }}
            >
              취소
            </button>
            <button
              type="button"
              className={s.dangerButton}
              disabled={pending}
              onClick={() => mutation.mutate()}
            >
              {showSpinner && <span className={s.spinner} aria-hidden="true" />}
              삭제
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function toDeleteErrorBanner(error: unknown): FormBanner | null {
  if (!error) return null;
  if (error instanceof ApiRequestError) {
    if (error.kind === 'cancelled' || error.code === 'GOLF_CLUB_NOT_FOUND') return null;
    if (error.code === 'FORBIDDEN_ORIGIN' || error.code === 'FORBIDDEN_PROXY') {
      return {
        message: '허용되지 않은 요청입니다. 앱을 새로고침해 주세요.',
        requestId: error.requestId,
      };
    }
    return { message: '삭제하지 못했어요. 다시 시도해 주세요.', requestId: error.requestId };
  }
  return { message: '삭제하지 못했어요. 다시 시도해 주세요.' };
}
