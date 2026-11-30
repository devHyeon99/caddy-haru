# 세션 로그: 라운드 추가 화면 SCR-02 (FR-001·002·005·006·008)

> 날짜: 2026-11-30 · 단계: Phase 3

## 목표
SCR-02 라운드 추가 화면을 ui-design §4.5대로 만들고, Playwright를 설치해 360px 레이아웃·3탭 흐름을 자동으로 검사한다. 수정 화면(SCR-02e)·삭제 확인 창(DLG-01)은 다음 작업.

## 한 일
- `apps/web/src/features/rounds/`
  - `round-form.ts`: 폼 값·처음 값·부 자동 선택·나인추가 자동/직접 금액·검사·D3 본문·서버 오류 → 화면(순수 함수)
  - `NewRoundPage.tsx`: 날짜(투명 `<input type="date">` 겹침)·부 세그먼트(기록 있는 부 회색·점)·골프장 선택·캐디피·오버피(누르면 전체 선택)·나인추가 [없음][1회][2회]·나인추가 금액(직접 입력함·되돌리기)·이 라운드 수입, 저장 두 곳, "버릴까요?" 창(`useBlocker`)
  - `api.ts`: D1(`date`)·D3, 저장 뒤 그날 D1 캐시에 바로 넣고 그 달·그날·월 통계 무효화
- 부 자동 선택·골프장 사라짐은 effect로 상태를 다시 쓰지 않고 그릴 때 끌어냄(eslint `react-hooks/set-state-in-effect`)
- 토스트에 이동 버튼 추가([같은 날 하나 더], 5초)
- AC-001-5: 골프장이 없으면 SCR-05f로 → 안내 문구 → 저장하면 그 날짜 SCR-02로
- 임시 홈에 [＋ 라운드 추가](오늘) + C1·D1(오늘) 미리 불러오기(ui-design §1.4)
- 공통 입력 스타일을 `shared/ui/form.css.ts`로 옮김(골프장 화면은 다시 내보내기로 그대로)
- 날짜 도우미 `shared/lib/date.ts`(한국 시간 오늘, `12월 3일 (목)`, 주소 `date` 검사)
- Playwright 1.65.1(정확한 버전) + Chromium: `playwright.config.ts`(360×640, 터치, `Asia/Seoul`, Vite 개발 서버), `e2e/fake-api.ts`(`page.route`), `e2e/layout-checks.ts`(가로 스크롤·44px), `e2e/round-new.spec.ts` 4개. CI에 브라우저 설치·E2E·실패 시 보고서 업로드 단계 추가
- 버그 발견(테스트 도구): `page.route('**/api/**')`가 Vite 모듈 `/src/shared/api/*.ts`까지 가로채 앱이 안 떴음 → 경로가 `/api/`로 시작하는 요청만 잡도록 고침
- 테스트: web 83 → 138개(`round-form.test.ts` 28, `round-screens.test.tsx` 24, `date.test.ts` 3), E2E 4개. 기존 `LoginPage.test.tsx`가 옛 홈 문구를 찾던 것을 [라운드 추가] 링크로 바꿈
- 초기 JS gzip 135,121바이트(약 132KiB, 기준 200KB 이하)

## 변경된 문서/파일
- `apps/web/src/features/rounds/*`, `apps/web/src/features/home/*`, `apps/web/src/features/golf-clubs/{GolfClubFormPage.tsx,golf-clubs.css.ts}`, `apps/web/src/shared/{lib/date*.ts,ui/form.css.ts,ui/toast*.ts,ui/Toaster.tsx}`, `apps/web/src/app/routes.tsx`
- `apps/web/{playwright.config.ts,tsconfig.e2e.json,tsconfig.json,package.json,e2e/*}`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`
- `docs/04-test/test-plan.md`, `docs/02-design/ui-design.md` 변경 이력, `docs/03-decisions/ADR-0010` 변경 이력, `docs/01-requirements/srs.md` §6, `docs/PROGRESS.md`

## 결정 사항
- (ADR-0010 변경 이력) Playwright 1.65.1, Chromium만, 가짜 API로 서버·DB 없이. `pnpm check`에는 넣지 않고 CI 별도 단계
- (ui-design 변경 이력, 명확화) 2·3부에서도 나인추가 [없음]은 열어 둠, 409 뒤 고른 부 유지, 버튼 있는 토스트 5초, 와이어프레임 요일 예시 정정

## 새로 생긴 질문
- 없음

## 다음 세션에 넘길 것
- ~~로컬 실제 API·DB로 SCR-02 저장 확인~~ (완료, 아래 "로컬 확인")
- ~~병합 뒤 운영 실기기: 라운드 저장, iOS 키패드 위 [저장](T-M01), 골프장 숨김 경로 재확인~~ (완료, 아래)
- SCR-02e 라운드 수정 + DLG-01 삭제 (FR-003)

## 로컬 확인 (사용자, 2026-11-30)
- 테스트 세션을 DB에 직접 넣는 방식은 권한 확인에서 막혀 쓰지 않았고, 사용자가 로컬에서 직접 로그인해 저장했다
- 라싸CC로 2026-11-30 1부 저장 → 토스트 [같은 날 하나 더] → 2부가 자동 선택된 채 저장 (AC-001-1, AC-005-2, UC-01 3c)
- DB(`docker exec -it caddy-db-1 psql -U caddy_haru -d caddy_haru`) `rounds` 2건: 캐디피 160,000·오버피 0·`nine_ext_count` 0·`nine_ext_fee` 0 (AC-002-1, AC-008-8). `played_on`은 한국 날짜 11-30(`created_at` 14:10 UTC = 23:10 KST)

## 병합 뒤 운영 확인 (2026-11-30)
- PR #17 병합(`add0341`) → CI(Playwright 단계 포함)·Deploy API 성공. Workers Builds가 main을 배포
- 웹: 운영 `index.html`이 `index-C8XlvrDa.js`(로컬 main 빌드와 같은 해시, "같은 날 하나 더" 문구 포함)를 줌, `/rounds/new` 200
- API: 처음 확인 때 `version` `0c7e8bf`(배포 훅을 보낸 지 약 1분, Render 빌드 중) → 14:28:34 UTC **`add0341`**. Worker 경유 `/api/health` 200·`/api/rounds` 401. (처음 Worker 경유 `/api/health`는 Render가 잠들어 있어 502 — Render 주소로 직접 깨운 뒤 정상)
- 사용자 실기기: 라운드 저장 성공, iOS Safari 숫자 키패드 위 상단 [저장] 보임(T-M01), 라운드가 있는 골프장 삭제 → 숨김(T-W11, FR-004 운영 확인 끝)
