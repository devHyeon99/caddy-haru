import { Navigate, type RouteObject, useLocation } from 'react-router';
import { LoginPage } from '../features/auth/LoginPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { RootLayout } from '../features/auth/RootLayout';
import { CalendarPage } from '../features/calendar/CalendarPage';
import { EditGolfClubPage, NewGolfClubPage } from '../features/golf-clubs/GolfClubFormPage';
import { EditRoundPage } from '../features/rounds/EditRoundPage';
import { NewRoundPage } from '../features/rounds/NewRoundPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { NotFoundPage } from './NotFoundPage';

// 라우트 표 — ui-design §2·§3.1. 통계·CSV는 지연 로딩(ADR-0009, NFR-002)
// RootLayout(SCR-00 깨우기) → /login(SCR-06) | RequireAuth(B4, AC-040-4) → 데이터 화면
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [
          // SCR-03 달력 = 홈 · SCR-03d 날짜 시트 (FR-010, ui-design §4.4·§4.8)
          { path: '/', element: <CalendarPage /> },
          // SCR-02 라운드 추가 (FR-001·002·005·006·008, ui-design §2)
          { path: '/rounds/new', element: <NewRoundPage /> },
          // SCR-02e 라운드 수정·DLG-01 삭제 (FR-003·005·008, ui-design §2)
          { path: '/rounds/:id', element: <EditRoundPage /> },
          // 예전 주소 — 쿼리(`month`·`date`)는 그대로 두고 홈으로
          { path: '/calendar', element: <CalendarRedirect /> },
          {
            path: '/stats',
            lazy: async () => {
              const { StatsPage } = await import('../features/stats/StatsPage');
              return { Component: StatsPage };
            },
          },
          { path: '/settings', element: <SettingsPage /> },
          // SCR-05f 골프장 추가·수정 (FR-004·006·007, ui-design §2)
          { path: '/settings/golf-clubs/new', element: <NewGolfClubPage /> },
          { path: '/settings/golf-clubs/:id', element: <EditGolfClubPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

function CalendarRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/${search}`} replace />;
}
