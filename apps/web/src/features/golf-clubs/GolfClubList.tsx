import { Link } from 'react-router';
import { formatWon } from '../../shared/lib/money';
import * as button from '../../shared/ui/button.css';
// 설정 화면의 다른 묶음("계정")과 같은 제목 모양
import { sectionTitle as sectionTitleClass } from '../settings/settings.css';
import { useGolfClubs } from './api';
import * as s from './golf-clubs.css';

export const NEW_GOLF_CLUB_PATH = '/settings/golf-clubs/new';
export const editGolfClubPath = (id: number) => `/settings/golf-clubs/${id}`;

/**
 * SCR-05 설정의 "골프장" 묶음 — ui-design §4.10 (FR-004, FR-006)
 * 순서는 C1 그대로(기본 골프장 먼저, 이름 순). 숨긴 골프장·다른 사용자의 골프장은 서버에서부터 오지 않는다(AC-004-4·7).
 */
export function GolfClubList() {
  const clubs = useGolfClubs();

  return (
    <section aria-labelledby="golf-club-heading">
      <h2 id="golf-club-heading" className={sectionTitleClass}>
        골프장
      </h2>

      {clubs.isPending && <p className={s.emptyText}>불러오는 중…</p>}

      {clubs.isError && (
        <div>
          <p className={s.banner} role="alert">
            골프장 목록을 불러오지 못했어요.
          </p>
          <button type="button" className={button.secondary} onClick={() => void clubs.refetch()}>
            다시 불러오기
          </button>
        </div>
      )}

      {clubs.isSuccess && clubs.data.length === 0 && (
        <p className={s.emptyText}>아직 등록한 골프장이 없어요. 근무하는 골프장을 추가해 주세요.</p>
      )}

      {clubs.isSuccess && clubs.data.length > 0 && (
        <ul className={s.list} aria-label="내 골프장">
          {clubs.data.map((club) => (
            <li key={club.id}>
              <Link
                to={editGolfClubPath(club.id)}
                className={s.row}
                aria-label={`${club.name}${club.isDefault ? ', 기본 골프장' : ''}, 기본 캐디피 ${formatWon(club.defaultCaddyFee)}, 수정`}
              >
                <span className={s.star} aria-hidden="true">
                  {club.isDefault ? '★' : ''}
                </span>
                <span className={s.rowName}>{club.name}</span>
                {club.isDefault && (
                  <span className={s.badge} aria-hidden="true">
                    기본
                  </span>
                )}
                <span className={s.rowFee} data-money aria-hidden="true">
                  {formatWon(club.defaultCaddyFee)}
                </span>
                <span className={s.chevron} aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link to={NEW_GOLF_CLUB_PATH} className={s.addLink}>
        <span aria-hidden="true">＋</span> 골프장 추가
      </Link>
    </section>
  );
}
