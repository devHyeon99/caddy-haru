# 세션 로그: 라운드 API (FR-001·002·003·005·008)

> 날짜: 2026-11-29 · 단계: Phase 3

## 목표
라운드 D1~D5 API를 골프장 모듈과 같은 구조로 만들고, 격리 표에 D2·D4·D5를 넣는다. 화면(SCR-02·02e·DLG-01, Playwright)은 다음 PR.

## 한 일
- 공유 타입 `packages/shared/src/api/round.ts`(`Round`·`RoundGolfClub`·`RoundListResponse`·`CreateRoundRequest`·`UpdateRoundRequest`), 날짜 도우미 `isCalendarDate`·`isCalendarMonth`·`isDateInRange`·`DATE_MIN/MAX`(`domain.ts`, 화면도 같은 규칙으로 쓸 수 있게)
- 검증 규칙: `Int`(금액 아닌 정수), `CalendarDate`(형식 `INVALID_FORMAT` / 2000~2099 밖 `OUT_OF_RANGE`), 메시지 조사 도우미 `josa`(골프장"을", 나인추가 금액"은"). 기존 "을(를)"·"은(는)" 메시지도 자연스럽게 바뀜
- `apps/api/src/rounds/`: DTO(D3·D4·D1 쿼리), `rounds.rules.ts`(값 합치기·400·422, DB 없이 단위 테스트), Repository(첫 인자 `userId`, `WHERE id AND user_id`, 골프장 조인도 `(golf_club_id, user_id)`), Service(검증 순서 400 → 404 → 422 → 409), Controller(D3 201 + Location, D5 204)
- 동시성: D3·D4는 골프장 행 `FOR SHARE`(숨김 확인과 저장 사이에 C4가 끼지 못함), D4는 라운드 행 `FOR UPDATE`. 중복은 미리 확인하지 않고 유니크 위반 → 409(동시 요청 5개 → 201 하나)
- 격리 표를 `test/isolation.e2e-spec.ts`로 옮기고 D2·D4·D5 추가(T-E07이 표와 라우트 목록을 비교)
- 테스트: API 98개 → 193개(`rounds.e2e-spec.ts` 81개, `rounds.rules.spec.ts` 11개, 격리 5개 라우트), shared 17개 → 20개
- T-D03: 로컬 Docker 이미지 빌드·기동 → `/api/health` 200, `/api/rounds`·`/api/rounds/1` 401 (shared 값 import가 이미지 안에서 동작)

## 변경된 문서/파일
- `packages/shared/src/{domain.ts,domain.test.ts,api/round.ts,index.ts}`
- `apps/api/src/rounds/*`, `apps/api/src/common/validation/field-rules.ts`, `apps/api/src/app.module.ts`, `apps/api/src/database/schema.ts`(주석만)
- `apps/api/test/{rounds,isolation}.e2e-spec.ts`, `golf-clubs.e2e-spec.ts`(격리 부분 이동)
- `docs/04-test/test-plan.md`, `docs/02-design/api-spec.md`·`data-model.md` 변경 이력, `docs/01-requirements/srs.md` §6, `docs/PROGRESS.md`

## 결정 사항
- (명확화, api-spec 변경 이력) 나인추가 횟수 ≥ 1인데 저장될 금액이 0이면 400 — 직접 0을 보냈거나 캐디피 1원이라 기본 금액이 0인 경우. DB CHECK와 같은 규칙이라 동작 변경이 아님
- 409·422의 `fields` 위치: 중복·1부만 → `slot`, 숨긴 골프장 → `golfClubId`, 횟수 0인데 금액 → `nineExtFee`. 404에는 `fields` 없음(없는 ID와 같은 응답)
- DDL 변경 없음

## 새로 생긴 질문
- 없음

## 다음 세션에 넘길 것
- ~~병합 뒤 운영 `/api/health`의 `version`이 새 커밋인지 확인 → `/api/rounds` 401 확인~~ (완료, 아래)
- 라운드 화면 SCR-02·02e·DLG-01 + Playwright 설치(T-W01·02·03·10). 부 자동 선택(AC-005-1·2)·1~3부 모두 찬 날 막기(AC-005-4)·기본 캐디피 채우기(FR-006)·나인추가 금액 자동/직접 상태(AC-008-5)는 화면 책임
- 운영에서 골프장 숨김 경로 재확인(라운드가 생긴 뒤)

## 병합 뒤 운영 확인 (2026-11-29)
- PR #15 병합(`81c1299`) → CI·Deploy API 성공
- 운영 `/api/health` 200, `version` `bb66b5b` → **`81c1299`**(병합 커밋) — Render가 새 이미지로 기동했음
- Worker 경유(`caddy-haru.eomhh99.workers.dev`): `/api/rounds?month=2026-12`·`/api/rounds/1`·`/api/golf-clubs` → 401 `UNAUTHENTICATED` (T-D03)
- 로그인 상태의 실제 라운드 저장은 라운드 화면이 생긴 뒤 실기기로 확인
