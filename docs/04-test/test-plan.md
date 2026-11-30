# 테스트 계획

> 상태: 초안 · 최종 수정일: 2026-12-01
> 출처: `api-spec.md` §11, `data-model.md` §7, `ui-design.md` §6. 이 문서가 테스트 목록의 기준이 되고, 설계 문서의 표는 이 문서를 가리킨다.

## 1. 도구 · 실행 (ADR-0010)

| 수준 | 도구 | 위치 | 실행 |
|---|---|---|---|
| 단위 | Vitest | `packages/shared/src/**/*.test.ts`, `apps/web/src/**/*.test.ts(x)`, `apps/api/src/**/*.spec.ts` | `pnpm test` |
| 통합 (실제 PG) | Vitest + `postgres:17` | `apps/api/test/**/*.int-spec.ts` | 로컬 `docker compose up -d db`(테스트가 `caddy_haru_test` DB를 만들고 비운 뒤 `drizzle/` 마이그레이션 적용, DB가 꺼져 있으면 DB 테스트만 건너뜀), CI 서비스 컨테이너(`TEST_DATABASE_URL`, 연결 실패 = 실패) |
| API E2E | Vitest + Supertest (Nest 앱을 메모리에서 띄움) | `apps/api/test/**/*.e2e-spec.ts` | `pnpm test` |
| 화면 컴포넌트 | Vitest + jsdom + Testing Library (`@testing-library/react`), 메모리 라우터 + 가짜 `fetch`(`src/test/`), 시간은 `vi.useFakeTimers` | `apps/web/src/**/*.test.tsx` | `pnpm test` |
| 화면 E2E | Playwright 1.65.1 (Chromium, 뷰포트 360×640, 터치, `Asia/Seoul`) — API는 `page.route` 가짜 응답(`e2e/fake-api.ts`), Vite 개발 서버만 띄움 | `apps/web/e2e/*.spec.ts` | `pnpm --filter @caddy-haru/web test:e2e` (처음 한 번 `playwright install chromium`). CI는 `pnpm build` 뒤 실행, 실패 시 보고서 업로드. `pnpm check`에는 넣지 않음(브라우저 필요) |
| 수동 | 실기기(iOS Safari·안드로이드 Chrome) | §5 | 체크리스트 |

- 테스트 이름이나 주석에 **AC ID**를 적는다(CLAUDE.md §4-7).
- CI(`.github/workflows/ci.yml`): 포맷 → 린트 → 타입 검사 → 테스트 → 빌드 → 초기 JS gzip 200KB 검사.

## 2. 단위 테스트

| ID | 대상 | 검증 | AC | 결과 |
|---|---|---|---|---|
| T-U01 | `defaultNineExtFee` | 160,000·1회 → 80,000 / 2회 → 160,000 / 155,555·1회 → 77,777 / 0회 → 0 | AC-008-1·3·5·8·9 | ✅ 2026-11-27 |
| T-U02 | `roundIncome`·`roundHalfUnits`·`formatRoundCount` | 260,000 · 1.5라운드, 2회 → 2라운드, 반 라운드 → "2"·"1.5" | AC-008-2·3 | ✅ 2026-11-27 |
| T-U03 | `averagePerRound` | 510,000/3 = 170,000, 420,000/2.5 = 168,000, 0건 → null, 원 단위 반올림 | AC-011-1·2·3·5 | ✅ 2026-11-27 |
| T-U04 | `isRoundSlot` | 1·2·3만 허용 | FR-005 | ✅ 2026-11-27 |
| T-U05 | `keysToInvalidateAfterRoundChange` | 그 달 D1·E1 + 그날 D1 | AC-001-1, AC-003-4 | ✅ 2026-11-27 |
| T-U06 | 주소 쿼리 파서(`month`·`date`) | 잘못된 값 → 이번 달로 대체 | ADR-0009 | ⬜ |
| T-U07 | 쿠키 읽기·쓰기 (`cookies.spec.ts`) | 중복·인코딩·따옴표, `HttpOnly; Secure; SameSite=Lax; Path=/` | ADR-0004 | ✅ 2026-11-28 |
| T-U08 | 세션 수명 (`session-policy.spec.ts`) | 30일, 15일 미만이면 연장 | ADR-0004 | ✅ 2026-11-28 |
| T-U10 | 라운드 값 합치기·규칙 (`rounds.rules.spec.ts`) | D3 기본값, 금액 생략 규칙(D3·D4), 1회+0원·캐디피 1원 → 400, 1부 외 나인추가·0회+금액 → 422 | AC-002-1, AC-008-1·3·4·5·7·8·9 | ✅ 2026-11-29 |
| T-U11 | 날짜 형식·범위 (`domain.test.ts`) | 실재 날짜(윤년), `YYYY-MM`, 2000~2099 | FR-001, Q-027 | ✅ 2026-11-29 |
| T-U12 | 날짜 표시 (`apps/web/src/shared/lib/date.test.ts`) | 한국 시간 오늘(UTC 15시 경계), `12월 3일 (목)`, 주소 `date` 검사 | FR-001, Q-027 | ✅ 2026-11-30 |
| T-U09 | 카카오 클라이언트 (`kakao.client.spec.ts`) | 인가 주소에 `scope` 없음, 토큰 교환 요청 형식, 2^63-1 회원번호 원문 유지, 안쪽 `id` 무시, 실패 → `KakaoError` | FR-040 | ✅ 2026-11-28 |

## 3. 통합 테스트 (실제 PostgreSQL — `data-model.md` §7)

| ID | 테스트 | 검증 | AC | 결과 |
|---|---|---|---|---|
| T-I01 | 중복 라운드 | 같은 `(user_id, played_on, slot)` 두 번 → 유니크 위반 → 409 | AC-005-3, AC-003-2 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` |
| T-I02 | 다른 사용자 같은 날짜·부 | A·B 각각 1부 → 둘 다 성공 | AC-005-3, NFR-003 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` |
| T-I03 | 나인추가 CHECK | 2부 + 1회, 3회, 1회 + 금액 0, 0회 + 금액 1 → CHECK 위반 | AC-008-7·8·10 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` (2부+1회·3회·1회+0원·0회+1원 위반, 1부 2회 성공) |
| T-I04 | 금액 CHECK | 캐디피 0·1,000,001, 오버피 -1 → CHECK 위반 | AC-001-3, AC-002-3 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` (기본 캐디피 0원도 위반) |
| T-I05 | 복합 FK | B의 라운드에 A의 `golf_club_id` → FK 위반 | AC-N003-1 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` |
| T-I06 | 골프장 삭제/숨기기 | 라운드 있는 골프장 DELETE → RESTRICT / Service는 숨기기 | AC-004-4·6 | ✅ 2026-11-29 DB: `golf-clubs-rounds.int-spec.ts`(23503 `rounds_club_user_fk`). Service 숨기기: `golf-clubs.e2e-spec.ts` C4 |
| T-I07 | 골프장 이름 중복 | 보이는 이름 두 개 → 위반 / 숨긴 이름 + 새 이름 → 성공 | AC-004-2, Q-026 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` (대소문자 다르면 다른 이름, 공백만·51자는 CHECK 위반) |
| T-I08 | 기본 골프장 하나 | `is_default` 두 개 → 위반, 숨긴 골프장 기본 지정 → 위반 | AC-004-3·5 | ✅ 2026-11-29 `golf-clubs-rounds.int-spec.ts` |
| T-I09 | 정수 집계 | AC-011-1·5 데이터로 SQL 합계·평균 일치 | AC-011-1·3·5, AC-N005-2 | ⬜ |
| T-I10 | 스키마 일치 | 마이그레이션 후 `pg_constraint`·`pg_indexes`에 §4 제약 이름이 모두 있음 | NFR-005, ADR-0003 | ✅ 2026-11-29 `users`·`sessions`(`schema.int-spec.ts`) + `golf_clubs`·`rounds`(`golf-clubs-rounds.int-spec.ts`: 제약 16개·인덱스 7개·FK 삭제 동작) |
| T-I11 | 사용자 유니크 | 같은 카카오 회원번호 두 번 → `users_provider_user_key` 위반, `provider`는 kakao만, 2^63-1 문자열 저장 | AC-040-2 | ✅ 2026-11-28 |
| T-I12 | 세션 제약 | 해시 31바이트 → CHECK 위반, 없는 사용자 → FK 위반, 사용자 삭제 → 세션 CASCADE | ADR-0004 | ✅ 2026-11-28 |

## 4. API E2E (`api-spec.md` §11)

| ID | 테스트 | 검증 | AC | 결과 |
|---|---|---|---|---|
| T-E01 | **헬스** | DB 없이(`DATABASE_URL` 없음, `DatabaseService`를 접근 시 실패하는 가짜로) A1 → 200, `Cache-Control: no-store`, 응답 형식. `/health`(접두사 없음) → 404 | NFR-002 | ✅ 2026-11-28 (DB 가짜 주입 보강. 이 테스트가 `@Public()` 누락으로 401이 되던 버그를 잡음) |
| T-E02 | **격리: 경로 ID** | B 쿠키로 A의 D2·D4·D5·C3·C4 → 404, A 데이터 불변 | **AC-N003-1** | ✅ 2026-11-29 C3·C4 + 2026-11-29 D2·D4·D5 (`isolation.e2e-spec.ts` 격리 표, A의 골프장·라운드 행 전체 불변) |
| T-E03 | **격리: 응답 구분 불가** | 위 응답과 "없는 ID" 응답을 `requestId`만 빼고 비교 → 같음 | **AC-N003-1** | ✅ 2026-11-29 C3·C4·D2·D4·D5: 본문(`requestId` 제외)·헤더 이름 목록이 "없는 ID"와 같음 |
| T-E04 | **격리: 본문 ID** | B가 A의 `golfClubId`로 D3·D4 → 404 `GOLF_CLUB_NOT_FOUND` | **AC-N003-1** | ✅ 2026-11-29 `rounds.e2e-spec.ts`: B가 A의 `golfClubId`로 D3 → 404(없는 ID와 본문 같음, 저장 안 됨), B 라운드를 A 골프장으로 D4 → 404(행 불변) |
| T-E05 | 격리: `userId` 주입 | 본문에 `userId` → 400 `UNKNOWN_FIELD` | NFR-003 | ✅ 2026-11-29 C2에 `userId`·`hiddenAt`·`id`, D3에 `userId`·`income`·`roundHalfUnits`·`id`, D4에 `userId`, D1 쿼리에 `userId` → 400 `UNKNOWN_FIELD` |
| T-E06 | **격리: 목록·집계** | B의 D1·E1·E2·F1·C1에 A 데이터 없음, 각자 합계 일치 | **AC-N003-2**, AC-004-7 | 🔶 2026-11-29 C1·D1(`month`·`date`, B 응답에 A의 ID·금액·골프장 이름 없음, 각자 자기 라운드만). E1·E2·F1은 해당 기능 때 |
| T-E07 | 라우트 누락 감지 | `:id` 라우트 전부가 격리 표에 있음 | AC-N003-1 | ✅ 2026-11-29 Nest 메타데이터의 `:id` 라우트 목록 = 격리 표(C3·C4·D2·D4·D5, `isolation.e2e-spec.ts`). 표에서 빠지거나 새 `:id` 라우트가 생기면 실패 |
| T-E08 | 인증 없음 | 쿠키 없이 비공개 라우트 → 401. **Nest 메타데이터에서 `@Public()`이 아닌 라우트를 모두 뽑아** 검사 → 새 라우트도 자동 포함. 없는 토큰·만료 세션 → 401 | **AC-040-4** | ✅ 2026-11-28 |
| T-E09 | 로그아웃 | B3 후 같은 쿠키로 B4 → 401, 세션 행 삭제, 쿠키 `Max-Age=0`. 세션 없어도 204, 다른 기기 세션은 유지 | **AC-040-3** | ✅ 2026-11-28 |
| T-E10 | Origin | 다른 Origin·Origin 없음으로 POST → 403 `FORBIDDEN_ORIGIN`, 데이터 변화 없음. GET은 검사 안 함 | NFR-003 | 🔶 2026-11-28 B3, 2026-11-29 C2·D3(다른 Origin → 403, 저장 안 됨) |
| T-E11 | 프록시 비밀 | `X-Proxy-Secret` 없음/틀림 → 403 `FORBIDDEN_PROXY`(A1은 예외, 없는 경로도 403) | architecture §5.1 | ✅ 2026-11-28 |
| T-E12 | 에러 형식 | 모든 4xx가 ADR-0008 형식, `requestId` = `X-Request-Id` | ADR-0008 | ✅ 2026-11-28 401·403·404, 2026-11-29 400(`fields` 포함·`INVALID_JSON`)·409·422(`fields[].code` = 최상위 `code`) |
| T-E13 | 입력 검증 | 캐디피 0·-1·1.5·"150000"·1,000,001, 오버피 -1, 나인추가 3 → 400 + `fields` | AC-001-2·3, AC-002-3, AC-008-10 | ✅ 2026-11-29 골프장 C2 + 라운드 D3: 캐디피 0·-1·1.5·"150000"·1,000,001·null, 오버피 -1·1.5·1,000,001·null, 나인추가 3·-1·"1", 나인추가 금액 -1·1,000,001, 부 0·4·"1", 날짜 2026-02-30·2026-12-3·시각 포함·1999·2100·숫자, `golfClubId` 0·2^31·"1" → 400 + `fields`, 저장 안 됨. D1 쿼리 형식 400 |
| T-E14 | 필수 항목 모두 표시 | 필수 4개 빼고 D3 → `fields` 4개 | AC-001-2 | ✅ 2026-11-29 C2 빈 본문 → `fields` 2개, **D3 빈 본문 → `fields` 4개**(날짜·부·골프장·캐디피 `REQUIRED`) |
| T-E15 | 나인추가 규칙 | 2부 + 1회 → 422, 1부를 2부로 PATCH → 422, 금액 생략 → 77,777 | AC-008-1·7·9 | ✅ 2026-11-29 `rounds.e2e-spec.ts` + `rounds.rules.spec.ts`: 2부+1회 → 422 `NINE_EXT_SLOT1_ONLY`(fields `slot`), 나인추가 있는 1부를 `{slot:2}` → 422·행 불변(횟수 0과 함께면 200), 금액 생략 → 80,000·160,000·77,777, 직접 금액 유지, 0회+금액 → 422, 1회+0원 → 400, D4 캐디피만 바꾸면 재계산·안 바꾸면 유지(AC-008-5) |
| T-E16 | 중복 | D3 두 번 → 409, D4 겹침 → 409, 동시 요청 → 하나만 201 | AC-005-3, AC-003-2 | ✅ 2026-11-29 D3 두 번 → 409 "이미 1부 기록이 있습니다."(fields `slot`), D4 겹침 → 409·행 불변, **동시 요청 5개 → 201 하나 + 409 넷**, 다른 사용자·다른 부는 허용 |
| T-E17 | 골프장 | 이름 중복 409, 기본 지정, 숨기기·삭제 결과 | AC-004-1~6 | ✅ 2026-11-29 `golf-clubs.e2e-spec.ts`: AC-004-1(공백 제거·201·Location)·2(409, 숨긴 이름 재사용)·3(추가·수정으로 기본 이동, false 해제, 없는 ID면 기존 기본 유지)·4·5(숨김·기본 해제·라운드 유지)·6(삭제)·C1 정렬, 숨긴 골프장 C3·C4 → 404, `:id` 형식 400 |
| T-E18 | FR-007 | 기본 캐디피 변경 → 기존 라운드·통계 불변 | AC-007-1·2·3 | 🔶 2026-11-29 C3로 기본 캐디피 변경 → DB `caddy_fee` 불변 + **D1 응답의 캐디피·나인추가 금액·수입 불변**. E1은 통계 때 |
| T-E19 | 통계 | AC-011-1·5 시드 → E1 일치, 빈 달 → 평균 `null` | AC-011-1~5, AC-N005-2 | ⬜ |
| T-E20 | CSV (Should) | BOM, 헤더, 수식 주입 이스케이프, 367일 → 422 | FR-031 | ⬜ |
| T-E21 | B1 로그인 시작 | 302 → 카카오 인가 주소, `__Host-oauth_state`(32바이트 base64url, 10분) | FR-040 | ✅ 2026-11-28 |
| T-E22 | B2 처음 로그인 | 사용자·세션 생성, 302 `/`, `__Host-sid` 속성(30일), DB에는 SHA-256 해시만, state 쿠키 삭제 | **AC-040-1**, ADR-0004 | ✅ 2026-11-28 |
| T-E23 | B2 재로그인 | 같은 회원번호 → 같은 `users` 행(B4 `id` 같음), 그 사용자의 만료 세션 정리 | **AC-040-2** | ✅ 2026-11-28 |
| T-E24 | B2 실패 경로 | 취소 → `cancelled`, state 불일치·쿠키 없음 → `state`, 카카오 실패·기타 오류·`code` 없음 → `kakao`. 모두 세션 없음·state 쿠키 삭제 | **AC-040-5** | ✅ 2026-11-28 |
| T-E25 | 세션 슬라이딩 | 남은 기간 14일 → 30일 연장 + `Set-Cookie`, 15일 이상 → `Set-Cookie` 없음. B4 응답에 카카오 회원번호 없음 | ADR-0004, AC-040-2 | ✅ 2026-11-28 |

## 5. 화면 E2E · 수동 (`ui-design.md` §6)

| ID | 테스트 | 방법 | AC | 결과 |
|---|---|---|---|---|
| T-W01 | 가로 스크롤 없음 | Playwright 360×640, 모든 라우트·상태에서 `scrollWidth ≤ clientWidth` | **AC-N001-1** | 🔶 2026-11-30 Playwright `round-new.spec.ts`: 홈·SCR-02 상태 10개(처음·긴 골프장 이름·나인추가 직접 입력 1,000,000원·부 오류·빈 칸 오류·기록 있는 부·500 배너·버릴까요 창·토스트·모두 찬 날) `scrollWidth ≤ clientWidth`. 다른 화면은 해당 화면 때 추가 (이전 수동 확인: 로그인·깨우기·설정·골프장 360px). 2026-12-01 `round-edit.spec.ts`: SCR-02e(숨긴 긴 골프장 이름·나인추가 2회 직접 입력 1,000,000원·오버피 1,000,000원·기록 있는 부)·DLG-01·홈 오늘 기록·홈 삭제 뒤 |
| T-W02 | 누르는 요소 44px | 같은 테스트에서 누르는 요소 전부 폭·높이 ≥ 44 | **AC-N001-2** | 🔶 2026-11-30 같은 테스트에서 보이는 `button·a·input·select·[role=radio]` 등 모두 44×44 이상(SCR-02·홈·토스트 [같은 날 하나 더]). 다른 화면은 해당 화면 때 (이전 수동 측정: SCR-05·05f·DLG-02). 2026-12-01 SCR-02e·DLG-01·홈 오늘 기록 행 |
| T-W03 | 30초 입력 | 사용자 테스트 + 탭 수 회귀(3번 클릭 + 입력 1회로 D3) | **AC-N001-3** | 🔶 2026-11-30 탭 수 회귀(Playwright): 홈 [라운드 추가] → [오버피] → `20000` → 상단 [저장] = **3탭 + 입력 1회**로 D3 한 번, 토스트·홈 복귀. 사용자 시간 측정(Phase 4)은 남음. 2026-11-30 운영 실기기(사용자)에서 라운드 저장 확인 |
| T-W04 | 깨우기 화면 | A1 지연·503 가짜 서버: 1.5초 전 안 보임, 이후 보임, 3분 후 실패 | NFR-002 | ✅ 2026-11-28 Vitest(가짜 시계): `server-wake.test.ts`(1.5초·3초 간격·8초 제한·3분 실패·다시 시도·오프라인), `auth-flow.test.tsx`(화면 단계 → [다시 시도] → B4). 로컬 브라우저: API 끈 채 열기 → 깨우기 화면 → API 켜기 → 로그인 화면 |
| T-W05 | 오버레이 저장 | 마지막 응답 15분 전으로 조작 → 저장 → D3가 한 번만 | NFR-002 | ✅ 2026-11-28 Vitest: `client.test.ts`·`WakeOverlay.test.tsx`(A1 503 → 200 뒤 POST 1번, [취소] → 안 보냄, 3분 → [다시 시도][닫기]). 실제 저장 화면은 라운드 구현 때 다시 확인 |
| T-W06 | 오류 표시 | 필수 4칸 비우고 저장 → 4칸 모두 문구 | **AC-001-2** | ✅ 2026-11-30 `round-screens.test.tsx`: 날짜·캐디피 비우고 저장 → 두 칸 문구·첫 칸 포커스·D3 안 보냄, 서버 400 `fields` 4개 → 4칸 모두 표시, 캐디피 0 → 범위 문구 |
| T-W07 | 자동 채움 | 컴포넌트 테스트 | AC-005-1·2·4, AC-006-1·2·3, AC-008-1·3·5·9 | ✅ 2026-11-30 `round-form.test.ts`(28)·`round-screens.test.tsx`(24): AC-005-1·2·4(부 자동·기록 있는 부 회색·모두 찬 날 저장 막기·날짜 바꾸면 다시 선택, 직접 고른 부는 유지), AC-004-3·AC-006-1·2·3(기본 골프장·기본 캐디피·골프장 바꾸면 캐디피, 직접 고친 캐디피는 D3에만), AC-008-1·3·4·5·6·7·9(자동 금액·직접 입력 유지·되돌리기·2부에서 [1회][2회] 막힘·부 칸 오류). 로컬 실제 API·DB(사용자): 1부 저장 → [같은 날 하나 더] → 2부 자동 선택·저장, DB 값 일치 |
| T-W08 | 로그아웃 뒤로 가기 | 로그아웃 → `history.back()` → 로그인 화면, 데이터 없음 | **AC-040-3** | ✅ 2026-11-28 Vitest `auth-flow.test.tsx`(B3 204 → 캐시 비움 → `/login` REPLACE → 뒤로 → B4 401 → 로그인, 데이터 문자열 없음, B3 네트워크 오류도 `/login`). 로컬 브라우저(실제 API·DB 세션)로 같은 흐름 확인. 2026-11-29 운영 실기기(휴대폰): 로그인 → 로그아웃 → 뒤로 가기 → 로그인 화면 |
| T-W09 | 로그인 오류 문구 | `/login?error=…` 각 문구 | **AC-040-5** | ✅ 2026-11-28 Vitest `login-error.test.ts`·`LoginPage.test.tsx`(cancelled·state·kakao·xyz, 주소에서 `error` 제거). 로컬 브라우저 360px: 배너·버튼 328×52 |
| T-W10 | 시트·대화상자 뒤로 가기 | 날짜 → 시트·`date` → 뒤로 → 닫힘·`date` 제거. 대화상자 뒤로 = 취소 | AC-003-3, ADR-0009 | 🔶 2026-11-29 DLG-02. 2026-11-30 SCR-02 "버릴까요?" 창: Vitest(`router.navigate(-1)`·[←] → 창, [계속 입력] 유지, [버리기] 나감, 바꾼 것 없으면 바로 나감)·Playwright(`page.goBack()` → 창, 주소 그대로 → [버리기] → 홈). 2026-12-01 DLG-01: Vitest(`router.navigate(-1)`·Esc·[취소] → 닫힘·D5 없음·수정 화면 그대로, 고친 상태에서 [라운드 삭제]를 눌러도 "버릴까요?"가 끼어들지 않음)·Playwright(`page.goBack()` → 닫힘·주소 `/rounds/901` 그대로·D5 없음). 시트는 달력 때 |
| T-W11 | 골프장 화면 | 목록 순서·★, 추가·수정·기본 변경·삭제(숨김/삭제), 화면 검증·400 `fields`·409·500 표시, 바뀐 필드만 C3, 없는 ID | AC-004-1~6, AC-007-1·2, FR-006 | ✅ 2026-11-29 Vitest `golf-club-form.test.ts`(16)·`golf-club-screens.test.tsx`(20). 로컬 실제 API·DB(360px): 빈 칸 저장 → 두 칸 문구 → 추가(첫 골프장 기본 켜짐) → 같은 이름 409 → 두 번째 추가 → 기본 캐디피·기본 변경(★ 이동) → 라운드 있는 기본 골프장 삭제 = 숨김 + 기본 해제 안내(DB `hidden_at`·라운드 유지) → 라운드 없는 골프장 = 완전 삭제. 2026-11-29 운영 실기기(PR #13 배포 뒤): 추가·수정·삭제 성공(운영에 라운드가 없어 숨김 경로는 라운드 구현 뒤). 2026-11-30 운영 실기기(사용자): 라운드가 있는 골프장 삭제 → 숨김 |
| T-W12 | 라운드 수정·삭제 화면 | 처음 값 = D2(캐디피 저장값 유지·나인추가 직접 입력 판단), 이 라운드의 부 선택 가능·다른 기록 부 비활성, 숨긴 골프장 "(숨김)", 바뀐 필드만 D4·바뀐 것 없으면 안 보냄, 409·422·404·500 표시, DLG-01 확인 뒤에만 D5·500·404 | AC-003-1·2·3·4, AC-004-4, AC-007-1, AC-008-4·5·7, AC-N003-1 | ✅ 2026-12-01 Vitest `round-edit-form.test.ts`(16)·`round-edit-screens.test.tsx`(19), Playwright `round-edit.spec.ts`(3): 홈 오늘 기록 → 캐디피 수정 → D4 `{ caddyFee }`만 → 홈 금액 갱신, [라운드 삭제] → [삭제] → D5 한 번 → 홈 "오늘 기록이 없어요" |
| T-M01 | 실기기 키패드 | iOS Safari에서 숫자 키패드 위 [저장] 보임 | ui-design §8 | ✅ 2026-11-30 운영 실기기(사용자, PR #17 배포 뒤): SCR-02에서 숫자 키패드가 올라와도 상단 [저장]이 보이고 저장됨 |

## 6. 배포 확인 (구현 1주차, architecture §8.2)

| ID | 확인 | 결과 |
|---|---|---|
| T-D01 | Worker 프록시 `redirect: 'manual'`로 302 그대로 전달 | ✅ 2026-11-28 운영 B1 → 302 `kauth.kakao.com`, B2 → 302 `/` |
| T-D06 | Worker 정적 자산: SPA 폴백·`_headers` 캐시·`/api/health` 프록시 | ✅ 2026-11-27 배포: `/` 캐디하루, `/calendar` 200, `/assets/*` immutable, `/api/health` 프록시 200 |
| T-D08 | 잠든 Render 깨우기 (15분 이상 쉰 뒤 운영 접속) | ✅ 2026-11-29 재확인(PR #9 배포 뒤, 사용자 실기기): 17분 이상 무접속 뒤 운영 접속 → 깨우기 화면 → 약 30초 안에 로그인 화면. 이전 결과: ❌ 2026-11-29 Worker 경유 A1이 0.2초 만에 502, 1분 40초 동안 깨어나지 않음(Worker 로그). 직접 요청은 12~13초 만에 깨움(2회). → SPA 직접 깨우기 추가(architecture §5.3) |
| T-D07 | 프록시 설정 누락 시 1101 대신 503 `proxy not configured` | 로컬 `wrangler dev` ✅ 2026-11-27 |
| T-D02 | 여러 `Set-Cookie` 헤더가 프록시를 거쳐도 모두 전달 | ✅ 2026-11-28 B2의 state 삭제 + `__Host-sid` 두 개 → 로그인 후 B4 200 |
| T-D03 | Render Docker 이미지 빌드·기동, `/api/health` 200 | ✅ 2026-11-27 `https://caddy-haru.onrender.com/api/health` → 200, `version` = main 커밋. ❌→✅ 2026-11-29 PR #11·#12 배포가 `Cannot find module '@caddy-haru/shared'`로 기동 실패(Render는 이전 이미지 유지, `version` `4eac88a`). PR #13(Dockerfile shared 복사 + 이미지 안 `require` 확인) 뒤 `version` `dd0ddb9`. **배포 확인은 `version`이 새 커밋인지로 본다**. 2026-11-29 라운드 브랜치 로컬 이미지: 기동, `/api/health` 200, `/api/rounds`·`/api/rounds/1` 401. 병합(PR #15) 뒤 운영 `version` `81c1299`, Worker 경유 `/api/rounds`·`/api/rounds/1` 401. 2026-12-01 PR #19 병합 커밋은 main CI 실패로 배포 건너뜀 → PR #20 뒤 `version` `74496b8` |
| T-D04 | Render 배포 훅·자동 배포 끄기 | ✅ 2026-11-28 무료 플랜에 Deploy Hook 있음. Auto-Deploy 끔, `deploy-api.yml` 첫 실행: 마이그레이션 적용 → 훅 200 → `ff35f93` 배포 |
| T-D05 | 카카오 동의 항목 없이 로그인 (운영 배포 후 실기기) | ✅ 2026-11-28 iOS 실기기: 동의 화면에 "회원번호"만 표시 → 로그인 → B4 `id: 1` (AC-040-1). 첫 시도 KOE006(콘솔 Redirect URI 미등록)은 콘솔 수정으로 해결 |

## 변경 이력
- 2026-11-27 작성: 설계 문서 4종의 테스트 표를 ID(T-U·T-I·T-E·T-W·T-M·T-D)로 통합, 도구(ADR-0010) 기록. 뼈대 단계 결과 반영(T-U01~05, T-E01)
- 2026-11-27 Pages → Workers 반영(T-D01), T-D06 추가
- 2026-11-27 첫 배포 결과: T-D03·T-D06 통과, T-D07 추가
- 2026-11-28 운영 배포 확인: T-D01·02·04·05 통과
- 2026-11-28 인증 구현: T-U07~09, T-I11·12, T-E21~25 추가. T-E01·08·09·11 통과, T-I10·E10·E12 일부 통과. 통합 테스트 실행 방식(§1) 기록
- 2026-11-28 인증 화면: T-W04·05·08·09 통과(Vitest 컴포넌트·단위, jsdom + Testing Library 도입). Playwright는 아직 설정하지 않음(T-W01·02·03·10 때 추가). T-U06(주소 쿼리 파서)은 이번 범위에 없음(달력·통계 때)
- 2026-11-29 T-D08 추가(실패): 잠든 Render가 Worker 경유 요청으로 깨어나지 않음. 직접 깨우기 단위 테스트를 `server-wake.test.ts`에 추가
- 2026-11-29 T-D08 재확인 통과(직접 깨우기 배포 뒤, 약 30초), T-W08 운영 실기기 확인 추가
- 2026-11-29 골프장 API: T-I01~08·10 통과(`rounds` 테이블을 함께 만들어 라운드 제약도 지금 검증), T-E05·07·17 통과, T-E02·03·06·10·12·13·14·18 일부 통과(골프장 부분)
- 2026-11-29 골프장 화면: T-W11 추가·통과, T-W10 일부(DLG-02), T-W01·02 수동 측정 추가
- 2026-11-29 T-D03 회귀(shared 패키지 누락) 기록·재통과, T-W11 운영 실기기 확인 추가
- 2026-11-29 라운드 API(D1~D5): T-U10·11 추가·통과, T-E02·03·04·05·07·12·13·14·15·16 통과, T-E06·10·18 라운드 부분 통과. 격리 표를 `isolation.e2e-spec.ts`로 옮김(골프장·라운드). T-D03 로컬 이미지 확인
- 2026-11-29 라운드 API 운영 배포 확인: T-D03 재통과(`version` `81c1299`, `/api/rounds` 401)
- 2026-11-30 라운드 추가 화면(SCR-02): Playwright 설치(1.65.1, CI 단계 추가). T-W06·07 통과, T-W01·02·03·10 SCR-02 부분 통과, T-U12 추가
- 2026-11-30 SCR-02 로컬 실제 API·DB 저장 확인(사용자, T-W07)
- 2026-11-30 SCR-02 운영 확인(PR #17, `version` `add0341`): T-M01 통과, T-W11 숨김 경로 운영 확인, T-W03 운영 저장
- 2026-12-01 라운드 수정·삭제 화면(SCR-02e·DLG-01): T-W12 추가·통과, T-W01·02·10 SCR-02e·DLG-01 부분 통과
- 2026-12-01 SCR-02e·DLG-01 운영 배포 확인(PR #19·#20, `version` `74496b8`, Worker 번들 = 로컬 main 빌드). T-W12 실기기 확인은 남음
