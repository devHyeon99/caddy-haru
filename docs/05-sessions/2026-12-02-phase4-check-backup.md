# 세션 로그: Phase 3 → 4 전환 점검 · 백업 워크플로

> 날짜: 2026-12-02 · 단계: Phase 3

## 목표
통계 화면까지 끝난 뒤 Phase 4로 넘어갈 수 있는지 점검하고, 막는 항목(백업)을 처리한다.

## 한 일
- **전환 점검**: SRS Must FR 11개 모두 운영 확인, `pnpm check`(실제 Postgres 포함) shared 21·web 215·api 205, Playwright 14 통과. test-plan의 ⬜·🔶 항목을 하나씩 확인 → 남은 것 5개(PROGRESS 참고). 전환은 보류
- **백업 필요성 논의**: 사용자가 1인 사용이라 백업이 필요한지 물음. 위험은 사용자 수와 무관(6시간 지난 실수, 마이그레이션·코드 버그, 계정 사고), 공개 저장소라 암호화는 빼면 안 됨을 설명하고 A(ADR-0006 그대로)·B(수동 CSV)·C(Neon 6시간만)를 비교. **사용자 선택: A**
- **`backup.yml` + `backup-db.sh`**: postgres:17 이미지로 pg_dump(direct) → `pg_restore --list` → 잡 안의 빈 postgres:17에 실제 복원 → 테이블별 행 수 요약 → age 암호화 → 아티팩트 `caddy-haru-YYYYMMDD`(90일, 압축 없음). 평문은 `/dev/shm`, 연결 문자열은 컨테이너 환경 변수로만
- **로컬 검증**(로컬 postgres:17, scratchpad의 테스트 age 키 — 끝나고 지움): 성공 흐름·복호화 왕복, 실패 4경우(공개키 없음·형식 틀림·연결 실패·비어 있지 않은 복원 DB) 모두 종료 코드 1·결과 파일 없음. shellcheck 0.10.0·actionlint 1.7.7 통과
- 사용자: `brew install age` 완료(1.3.2)

## 변경된 문서/파일
- `.github/workflows/backup.yml`, `.github/scripts/backup-db.sh` (새 파일)
- `docs/03-decisions/ADR-0006-backup-strategy.md` — 검사 보강(빈 DB 실제 복원), 유지 결정 기록
- `docs/02-design/architecture.md` — §9 `backup.yml` 요점, 변경 이력
- `docs/04-test/test-plan.md` — T-D09·T-D10 추가
- `docs/PROGRESS.md`

## 결정 사항
- 백업은 ADR-0006 그대로 유지 (사용자 선택, ADR 변경 이력에 기록)
- 검사에 "빈 DB에 실제 복원"을 더함 — 목차(`--list`)만으로는 복원 실패를 못 잡는다. 결정 변경이 아니라 구현 보강이라 새 ADR 없이 ADR-0006 변경 이력에 기록

## 새로 생긴 질문
- 없음

## 운영 첫 실행
- 사용자: age 키 생성, `BACKUP_AGE_RECIPIENT` 등록(이름으로만 확인)
- PR #26 병합 → `Backup DB` 수동 실행 성공(run 46678807744): 아티팩트 `caddy-haru-20261202` 15,834바이트·만료 2027-03-01, 빈 DB 복원 성공, 행 수 users 1·golf_clubs 2·rounds 7·sessions 8. 로그(439줄)에 연결 문자열·개인키 없음 (T-D09 ✅)

## 복원 연습 (T-D10)
- 사용자: 아티팩트 내려받기 → 연습용 DB 생성 → 개인키로 복호화해 파이프로 `pg_restore`(오류 없음)
- 확인: 행 수가 백업 요약과 같음, public 제약 22개·인덱스 11개 = 로컬 DB와 같음. 연습 DB와 내려받은 파일 삭제

## 다음 세션에 넘길 것
- 사용자: 개인키 두 곳 보관 확인 뒤 원본 키 파일 삭제. 다음 복원 연습 2027-03
- 그 뒤 전환 점검의 남은 항목 ②~⑤ → Phase 4 전환
