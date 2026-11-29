import * as s from './toast.css';
import { useToast } from './toast';

/** 토스트 자리 — RootLayout에 하나. 화면 읽기 프로그램에도 읽히도록 `role="status"` */
export function Toaster() {
  const toast = useToast();
  return (
    <div className={s.region} role="status" aria-live="polite">
      {toast && (
        <p key={toast.id} className={s.toast}>
          {toast.message}
        </p>
      )}
    </div>
  );
}
