import { Link } from 'react-router';
import * as s from './toast.css';
import { dismissToast, useToast } from './toast';

/** 토스트 자리 — RootLayout에 하나. 화면 읽기 프로그램에도 읽히도록 `role="status"` */
export function Toaster() {
  const toast = useToast();
  return (
    <div className={s.region} role="status" aria-live="polite">
      {toast && (
        <p key={toast.id} className={s.toast}>
          <span className={s.message}>{toast.message}</span>
          {toast.action && (
            <Link to={toast.action.to} className={s.action} onClick={dismissToast}>
              {toast.action.label}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
