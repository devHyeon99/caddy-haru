# 세션 로그: 골프장 화면 (FR-004·006·007)

> 날짜: 2026-11-29 · 단계: Phase 3

## 목표
설정(SCR-05)의 골프장 목록, SCR-05f 추가·수정, DLG-02 삭제 확인 창을 만든다. API는 바꾸지 않는다(PR #11 그대로).

## 한 일
- PROGRESS: 골프장 API를 "PR #11 병합·운영 배포 확인 완료"로 고침(사용자 확인: Deploy API 성공, Neon 마이그레이션 `0001` 적용)
- `features/golf-clubs/`
  - `api.ts`: C1~C4 호출, `useGolfClubs`, C1 순서 정렬(기본 먼저, 코드 포인트 순 = 서버 `COLLATE "C"`), 저장·삭제 성공 시 C1 캐시를 바로 고친 뒤 무효화
  - `golf-club-form.ts`: 화면 검증(이름 앞뒤 공백 제거 후 1~50자·코드 포인트, 기본 캐디피 1~1,000,000 정수), C2 본문·C3 바뀐 필드만, 서버 오류 → 칸/배너 변환, C4 결과 문구, `:id` 파서
  - `GolfClubList.tsx`(SCR-05), `GolfClubFormPage.tsx`(SCR-05f 추가·수정·찾을 수 없어요), `DeleteGolfClubDialog.tsx`(DLG-02)
- 공통: `shared/ui/toast.ts`·`Toaster.tsx`(RootLayout에 하나), `shared/lib/money.ts`(금액 입력·표시), `shared/ui/use-delayed-flag.ts`(0.3초 뒤 스피너), `query-keys.ts`에 `keysToInvalidateAfterGolfClubChange`(C1 + 라운드 전부 — 이름 변경·숨김이 라운드 응답에 보이므로)
- 테스트: `golf-club-form.test.ts`(16), `golf-club-screens.test.tsx`(20, 가짜 C1~C4 서버). web 83개 통과, `pnpm check` 통과
- 로컬 확인(docker DB + `pnpm dev`, 360×640, DB에 테스트 사용자·세션을 넣어 로그인 상태 재현): 빈 칸 저장 → 두 칸 문구·이름에 포커스 → "  가나 CC " 추가(첫 골프장 기본 켜짐) → 같은 이름 409 → 다라 GC 추가 → 다라 GC 기본 캐디피·기본 변경(★ 이동) → DLG-02 열고 뒤로 가기 = 닫힘 → DB에 라운드 1건 넣고 다라 GC 삭제 = 숨김 + 기본 해제 안내(DB `hidden_at`, 라운드 유지) → 가나 CC 삭제 = 완전 삭제. 긴 이름 말줄임, `scrollWidth 360`, 누르는 요소 모두 44px 이상. 테스트 사용자·데이터는 확인 뒤 삭제
- 로컬 확인 중 고친 것: 상단 바 `margin: -var(...)`가 잘못된 CSS라 무시됨 → `calc(-1 * …)`, [골프장 삭제]를 [저장]에서 24px 떨어뜨림

## 변경된 문서/파일
- `apps/web/src/features/golf-clubs/*`(새로), `features/settings/SettingsPage.tsx`, `app/routes.tsx`, `features/auth/RootLayout.tsx`, `shared/{ui,lib,api/query-keys.ts}`, `test/setup.ts`
- `docs/02-design/ui-design.md` 변경 이력(설계에 없던 세부), `docs/04-test/test-plan.md`(T-W11 추가, T-W01·02·10 일부), `docs/01-requirements/srs.md` §6, `docs/PROGRESS.md`

## 결정 사항
- 토스트는 직접 만든 작은 저장소(라이브러리 추가 없음, ADR-0009 "토스트는 구현하면서 정한다")
- DLG-02 기록 항목은 라우터 `navigate(같은 주소, { state })`로 쌓음(ADR-0009 동작 그대로, ui-design 변경 이력)
- 화면 검증 문구는 서버와 같은 규칙, 문구는 자연스러운 한국어로(서버 문구가 오면 서버 문구)
- 하단 탭 바·"라운드 추가에서 넘어옴" 흐름은 라운드·달력 화면 때

## 새로 생긴 질문
- 없음

## 운영 확인 중 발견: API 기동 실패 (같은 날 이어서)
- 사용자 실기기(PR #12 배포 뒤): 골프장 저장 → "저장하지 못했어요" + 오류 번호. 운영 `/api/health`의 `version`이 `4eac88a`(PR #9), `/api/golf-clubs`가 인증 없이 404 → 골프장 라우트가 없는 옛 서버
- Render 로그(사용자 제공): PR #11·#12 배포 모두 `Cannot find module '@caddy-haru/shared'`로 종료 → Render는 이전 이미지를 유지
- 원인: `pnpm deploy --legacy`가 workspace 패키지를 `/repo/packages/shared` 심볼릭 링크로 남김(최종 단계에 `/repo` 없음). 골프장 DTO가 처음으로 shared의 값(`FEE_MAX` 등)을 import. 그전에는 타입 import만 있어 컴파일 때 지워졌음
- `Deploy API`(GitHub Actions)는 배포 훅 응답(200)만 보므로 Render 기동 실패를 모름
- 수정(브랜치 `fix/docker-shared-package`): Dockerfile에서 링크를 실제 파일(package.json + dist)로 바꾸고, 최종 이미지에서 `node -e "require('@caddy-haru/shared')"`로 확인 → 같은 문제는 빌드 단계에서 실패. 로컬 이미지 기동·`/api/health` 200·`/api/golf-clubs` 401 확인
- PR #13 병합 → 운영 `version` `dd0ddb9`(Deploy API 성공 약 1분 뒤), `/api/golf-clubs` 인증 없이 401 → **사용자 실기기에서 골프장 추가·수정·삭제 성공**
- 앞으로: 배포 확인은 "Deploy API 성공"이 아니라 운영 `/api/health`의 `version`이 새 커밋인지로 본다

## 다음 세션에 넘길 것
- (완료) PR #13 병합·운영 확인
- 라운드 구현 뒤 운영에서 골프장 숨김(라운드 있는 골프장 삭제) 재확인
- (제안) CI에서 Docker 이미지 빌드·기동 확인, 또는 `deploy-api.yml`이 배포 뒤 `/api/health` `version`을 기다리게
- 라운드(FR-001·002·003·005·008) + Playwright 설치
