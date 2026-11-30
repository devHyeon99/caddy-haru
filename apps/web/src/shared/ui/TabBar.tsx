import { NavLink } from 'react-router';
import * as s from './tab-bar.css';

const TABS = [
  // 달력이 홈 (ui-design §4.4)
  { to: '/', label: '달력', end: true },
  { to: '/stats', label: '통계', end: false },
  { to: '/settings', label: '설정', end: false },
] as const;

/**
 * 하단 탭 바 — SCR-03·04·05에만, 탭 3개 (ui-design §2). 지금 화면의 탭은 `aria-current="page"`.
 * `data-tab-bar`: 토스트가 이 바 위로 올라가는 기준 (toast.css)
 */
export function TabBar() {
  return (
    <nav className={s.bar} aria-label="주요 화면" data-tab-bar="">
      <ul className={s.list}>
        {TABS.map((t) => (
          <li key={t.to} className={s.item}>
            <NavLink to={t.to} end={t.end} className={s.tab}>
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
