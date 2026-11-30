# 세션 로그: 통계 화면 SCR-04

> 날짜: 2026-12-01 · 단계: Phase 3

## 목표
월별 통계 화면(SCR-04)을 구현한다 (FR-011). E1(`GET /api/stats/monthly`)은 달력 작업 때 이미 구현돼 화면만 만든다.

## 한 일
- **SCR-04** (`apps/web/src/features/stats/`): 자리만 있던 `StatsPage`를 ui-design §4.9 그림대로 교체. 총수입(32px), 캐디피·나인추가(횟수)·오버피 합계, 라운드 수(환산 + "N건 + 나인추가 M회")·라운드당 평균(서버 값, `null` → `-`), "나인추가 1회 = 0.5라운드" 안내
- 달 이동은 달력 도우미(`parseMonthParam`·`adjacentMonth`·`formatMonthTitle`)와 스타일을 그대로 씀. 주소 `/stats?month=` replace, 제목 = 이번 달
- E1은 달력과 같은 훅·캐시 키(`useMonthlyStats`) → 저장·수정·삭제 뒤 무효화가 통계에도 반영
- 실패 배너 + 오류 번호 + [다시 시도], 실패 중에는 숫자를 감춤
- 연간 탭(Should FR-012·030·031)은 설계대로 숨김
- 테스트: `stats.test.ts` 3 · `stats-screens.test.tsx` 9 (AC-011-1·2·3·5, T-U06, 캐시 공유), Playwright `stats.spec.ts` 2 (한 달 최대 금액대 155,000,000원·빈 달 360px 레이아웃, 달력 → [통계] 탭). 전체 web 215 · E2E 14 통과, typecheck·lint·format 통과
- 빌드: 통계 조각 gzip 약 1.2KB(지연 로딩), 초기 JS gzip 약 140KB 그대로
- 360px 스크린샷으로 와이어프레임과 비교

## 변경된 문서/파일
- `apps/web/src/features/stats/` — `StatsPage.tsx`, `stats.ts`, `stats.css.ts`, 테스트 2개
- `apps/web/e2e/stats.spec.ts`
- `docs/02-design/ui-design.md` — 변경 이력(SCR-04 구현 세부)
- `docs/04-test/test-plan.md` — T-W14 추가, T-W01·02 갱신
- `docs/01-requirements/srs.md` — §6 FR-011
- `docs/PROGRESS.md`

## 결정 사항
- 탭 바 [통계]는 늘 이번 달로 연다(달력에서 보던 달을 넘기지 않음). 좌우 밀기는 달력에만. 설계 범위 안 구현 세부라 ADR 없이 ui-design 변경 이력에 기록

## 새로 생긴 질문
- 없음

## 운영 배포 확인
- PR #24 병합 → main CI·Deploy API 성공, 운영 `version` `5f5df68`, Worker 번들 = 로컬 main 빌드 해시(`index-EMfQ3gue.js`·`StatsPage-DWBE7l53.js`), `/stats` 200, `/api/stats/monthly` 401
- 사용자 실기기(PR #24 배포 뒤): [통계] 탭 → 이번 달 통계, [◀][▶] 달 이동, 총수입·라운드 수가 달력 월 합계와 같음, 라운드 수정 뒤 통계에 바로 반영 모두 정상 → **FR-011 운영 확인 끝, Must 기능 구현 끝**

## 다음 세션에 넘길 것
- Phase 3 → 4 전환 점검, 백업 워크플로·age 키(실데이터 전 필수)
