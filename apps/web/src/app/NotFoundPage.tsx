import { Link } from 'react-router';
import * as button from '../shared/ui/button.css';
import * as layout from '../shared/ui/layout.css';

/** 없는 주소 — [홈으로](달력)는 다른 버튼처럼 52px (AC-N001-2, T-W02) */
export function NotFoundPage() {
  return (
    <main className={layout.page}>
      <h1 className={layout.title}>페이지를 찾을 수 없어요</h1>
      <Link to="/" replace className={button.secondary}>
        홈으로
      </Link>
    </main>
  );
}
