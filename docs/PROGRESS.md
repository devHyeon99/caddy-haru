# 진행 현황

> 세션 시작 시 가장 먼저 읽고, 세션 종료 시 반드시 갱신한다.
> 최종 수정일: 2026-12-02

## 현재 단계

**Phase 4 — 검증/배포** (2026-12-02 진입, 사용자 승인) · M1 설계 확정 2026-11-27 · **M2 MVP 2026-12-02 달성** (목표 12-19보다 빠름) · 다음 목표: M3 실사용 2026-12-26

## 최근 완료

- [x] 2026-11-26 문서 체계 뼈대 구축 (CLAUDE.md, docs/ 구조, 템플릿, 세션 가이드)
- [x] 2026-11-26 1·2차 인터뷰: Q-001~Q-016 해결
- [x] 2026-11-26 Must 요구사항 인수 조건 작성 (SRS §5), Q-017~Q-020 해결
- [x] 2026-11-26 **M0 달성: Must 요구사항 확정**, 헌장 확정 → Phase 2 진입
- [x] 2026-11-26 확정 후 변경: **나인추가(FR-008)** 추가, Q-021~Q-024 해결
- [x] 2026-11-27 **ADR-0002 기술 스택 결정:** React(Vite) + NestJS + Neon, Cloudflare Pages + Render 무료. NFR-002 콜드 스타트 예외 추가
- [x] 2026-11-27 Q-025 해결: AC-N001-3은 서버가 깨어난 뒤부터 30초로 측정 (확정 후 변경, 사용자 승인)
- [x] 2026-11-27 **`architecture.md` 상세 작성 (검토중):** NestJS 모듈·레이어, NFR-003 강제·AC-N003 테스트 방식, 카카오 OAuth·DB 세션 시퀀스, 프록시·서버 깨우기, NFR 대응 표, 디렉터리 구조, 배포, 백업
- [x] 2026-11-27 ADR-0004 DB 세션 · ADR-0005 명시적 userId + 복합 FK · ADR-0006 백업(Neon 6시간 + 매일 암호화 pg_dump) · ADR-0007 pnpm workspaces
- [x] 2026-11-27 **`data-model.md` 작성 (검토중):** ERD, `users`·`sessions`·`golf_clubs`·`rounds` 컬럼별 요구사항 ID, 목표 DDL(CHECK·부분 유니크·복합 FK `RESTRICT`), 정수 집계(반 라운드 단위), 제약 테스트 목록
- [x] 2026-11-27 **ADR-0003 ORM = Drizzle** (Prisma·TypeORM과 비교, 버전 고정, SQL 마이그레이션 리뷰). Q-026 해결: 숨긴 골프장과 같은 이름 추가 **허용**
- [x] 2026-11-27 **`api-spec.md` 작성 (검토중):** 엔드포인트 17개(health·인증 4·골프장 4·라운드 5·월/연 통계·CSV), 요청/응답 JSON·검증 규칙·상태 코드·AC, 400(형식)/409(유니크)/422(업무 규칙) 구분, **남의 리소스 ID = 404**(403은 Origin·프록시 비밀에만), 테스트 연결. **ADR-0008 에러 형식 승인**, **Q-027 해결: 날짜 허용 범위 2000~2099**

- [x] 2026-11-27 **`ui-design.md` 작성 (검토중):** 화면 13개(SCR-00 깨우기·00o 오버레이·06 로그인·01 홈·02/02e 라운드 추가·수정·03/03d 달력·날짜 시트·04 통계·05/05f 설정·골프장, DLG-01·02), 화면 흐름도 2개, 360px 와이어프레임, 서버 에러 → 화면 매핑, `/login?error=` 문구, **30초 흐름 = 3탭 + 5키(약 10초)**, 검증 방법. SRS §6 "설계 문서" 칸 채움 → **설계 문서 4종 초안 완료**

- [x] 2026-11-27 **M1 달성: 설계 4종 확정** (architecture·data-model·api-spec·ui-design, 사용자 승인) → **Phase 3 진입**
- [x] 2026-11-27 **모노레포 뼈대** (브랜치 `chore/monorepo-scaffold`): pnpm workspaces, `packages/shared`(도메인 상수·계산식·에러 타입, 단위 테스트 17개), `apps/api`(NestJS 12, `/api/health` + E2E), `apps/web`(Vite 8·React 19·Router·Query·vanilla-extract, Worker 프록시), CI, Dockerfile, PR 템플릿. 초기 JS **gzip 110KB**
- [x] 2026-11-27 **ADR-0010** 테스트·도구(Vitest 통일, TypeScript 6.0 고정, Node 24). **ADR-0009 개정**: vaul 유지보수 중단 → 시트도 Radix Dialog. `test-plan.md`에 설계 4종 테스트 표 통합(T-U·I·E·W·D)
- [x] 2026-11-27 **첫 배포 성공**: 브라우저 → Worker(`caddy-haru.eomhh99.workers.dev`) → Render(`caddy-haru.onrender.com`) `/api/health` 200. Render Auto-Deploy는 DB·마이그레이션 전까지 켜 둠(이후 `deploy-api.yml`로 전환)
- [x] 2026-11-27 **ADR-0002 개정: Cloudflare Pages → Workers 정적 자산** (대시보드에서 Pages가 "레거시"로 표시). Worker 1개가 SPA + `/api/*` 프록시(`run_worker_first`). 로컬 `wrangler dev`로 프록시·SPA 폴백 확인
- [x] 2026-11-27 **앱 이름 = 캐디하루** (영문 CaddyHaru, 식별자 `caddy-haru`, 헌장 §0). GitHub 공개 저장소 `devHyeon99/caddy-haru` 생성
- [x] 2026-11-28 **인증 API 구현 (FR-040, 브랜치 `feat/auth`)**: Drizzle 0.45.4(`users`·`sessions`, 마이그레이션 `0000`), lazy DB 연결, 카카오 OAuth B1·B2, DB 세션(`__Host-sid`, SHA-256 해시, 30일 슬라이딩), B3 로그아웃, B4 me, 전역 `SessionGuard`·`@Public()`·`@CurrentUser()`, `ProxySecretMiddleware`·`OriginCheckMiddleware`, ADR-0008 전역 예외 필터·`X-Request-Id`. 테스트 47개(실제 PG 17), CI에 postgres 서비스, `deploy-api.yml`(CI 성공 → 마이그레이션 → 배포 훅). 테스트가 `/api/health` `@Public()` 누락(401) 버그를 잡음
- [x] 2026-11-28 **인증 화면 구현 (FR-040, 브랜치 `feat/auth-screens`)**: fetch 래퍼(`shared/api/client.ts`: ADR-0008 에러 파싱, 401 → 캐시 비우고 `/login` replace, 502·503·504·시간 초과 → 깨우기, 조회 1회 재시도·저장 재전송 없음, 14분 사전 확인), 깨우기 상태(`server-wake.ts`: 1.5초·3초·8초·3분), SCR-00 깨우기·SCR-00o 오버레이·SCR-06 로그인(`/login?error=` 문구, 카카오 버튼 가이드 값)·인증 가드(B4)·SCR-05 로그아웃(B3). 테스트 43개(T-W04·05·08·09, AC-040-3·4·5), jsdom + Testing Library 추가(ADR-0010). 초기 JS **gzip 123KB**. 로컬 API·DB로 로그인 오류·로그아웃 뒤로 가기·깨우기 화면 확인
- [x] 2026-11-29 **운영 버그 수정: 잠든 Render가 깨어나지 않음** — Worker 경유 `/api/health`가 즉시 502(T-D08 ❌). SPA가 Render 주소로 직접 `no-cors` 깨우기 요청을 보내도록 변경(architecture §5.3·ADR-0002 개정, 사용자 승인, PR #9 병합)
- [x] 2026-11-29 **운영 확인 (사용자 실기기)**: T-D08 통과(17분 이상 무접속 뒤 깨우기 화면 → 약 30초 안에 로그인 화면), T-W08 운영 확인(로그인 → 로그아웃 → 뒤로 가기 → 로그인 화면). **인증(FR-040) 운영 확인 끝**
- [x] 2026-11-29 **골프장 API 구현 (FR-004·006·007, 브랜치 `feat/golf-clubs`)**: 마이그레이션 `0001`(`golf_clubs` + `rounds` 테이블만, data-model §4 그대로), C1~C4(기본 골프장 이동은 트랜잭션 + 사용자 행 잠금, C4는 라운드 없으면 삭제·있으면 숨기기·FK `RESTRICT` 경쟁 시 숨기기), 전역 `ValidationPipe`(class-validator 0.15.1, 필드 코드 `REQUIRED`·`INVALID_TYPE`·`OUT_OF_RANGE`·`TOO_LONG`·`UNKNOWN_FIELD`, 숫자 자동 변환 끔), `INVALID_JSON`, `ParseIdPipe`, 공유 타입 `GolfClub` 등. 테스트: API 98개(+51), T-I01~08·10·T-E05·07·17 통과. 테스트가 `"01"` → 1 자동 변환 버그를 잡음
- [x] 2026-11-29 **골프장 API 병합** (PR #11): Neon에 마이그레이션 `0001` 적용 확인. Deploy API는 성공으로 표시됐지만 Render 기동은 실패했음(아래 수정)
- [x] 2026-11-29 **골프장 화면 구현 (FR-004·006·007, 브랜치 `feat/golf-club-screens`)**: SCR-05 골프장 목록(C1 순서·★·기본 배지·말줄임), SCR-05f 추가·수정(서버와 같은 규칙으로 먼저 검사, 400 `fields`·409 → 칸 아래, 500 → 배너 + 오류 번호, 바뀐 필드만 C3, 첫 골프장은 기본 켜짐, 없는 ID → C1 다시 불러온 뒤 "찾을 수 없어요"), DLG-02(Radix Dialog, 처음 포커스 [취소], 뒤로 가기 = 취소, `hidden`/`deleted` 토스트, 기본 해제 안내), 공통 토스트·금액 입력 도우미. 저장 성공 시 C1 캐시 바로 고친 뒤 무효화(라운드 캐시도). 테스트 web 83개(+36). 로컬 실제 API·DB(360px)로 추가 → 409 → 수정 → 기본 변경 → 숨김 → 삭제 확인. 초기 JS **gzip 132KB**
- [x] 2026-11-29 **운영 API 기동 실패 수정 (PR #13)**: Render 로그 `Cannot find module '@caddy-haru/shared'` — `pnpm deploy --legacy`가 shared를 끊어지는 심볼릭 링크로 남김. Dockerfile에서 실제 파일 복사 + 최종 이미지 `require` 확인. 병합 뒤 운영 `version` `4eac88a` → `dd0ddb9`, `/api/golf-clubs` 404 → 401
- [x] 2026-11-29 **골프장 운영 확인 (사용자 실기기)**: 골프장 추가·수정·삭제 성공 (FR-004·006·007)
- [x] 2026-11-29 **라운드 API 구현 (FR-001·002·003·005·008, 브랜치 `feat/rounds`)**: D1(`month`·`date`, 날짜 → 부 순)·D2·D3(201 + Location)·D4(기존 값과 합친 결과 검증)·D5(204). 검증 순서 400 → 404 → 422 → 409, 남의 `golfClubId` → 404, 숨긴 골프장 → 422(D4는 바꿀 때만), 나인추가 1부만·최대 2회·0회+금액 422·금액 생략 → shared `defaultNineExtFee`. 골프장 행 `FOR SHARE`·라운드 행 `FOR UPDATE`, 중복은 유니크 위반 → 409(동시 5개 → 201 하나). 공유 타입 `Round` 등, 날짜 도우미. 격리 표를 `isolation.e2e-spec.ts`로 옮기고 D2·D4·D5 추가. 테스트 API 193개(+95). 로컬 Docker 이미지 `/api/rounds` 401 확인(T-D03). DDL 변경 없음
- [x] 2026-11-29 **라운드 API 병합·운영 확인** (PR #15): CI·Deploy API 성공, 운영 `/api/health` `version` `bb66b5b` → `81c1299`(병합 커밋), Worker 경유 `/api/rounds?month=`·`/api/rounds/1`·`/api/golf-clubs` 401 (T-D03)
- [x] 2026-11-30 **라운드 추가 화면 SCR-02 (FR-001·002·005·006·008, 브랜치 `feat/round-screens`)**: `/rounds/new?date=`. 부 자동 선택(그날 D1, 기록 있는 부 회색·점, 모두 찬 날 저장 막기)·기본 골프장·기본 캐디피 채우기·골프장 바꾸면 캐디피·나인추가 자동/직접 금액·되돌리기·2·3부 나인추가 오류(AC-008-7)·이 라운드 수입. 저장 두 곳, 409·422·404·500 표시, 토스트 [같은 날 하나 더], "버릴까요?"(`useBlocker`), 골프장 없으면 SCR-05f → 저장 뒤 SCR-02(AC-001-5). 임시 홈에 [라운드 추가] + C1·D1 미리 불러오기. **Playwright 1.65.1 설치**(CI 단계 추가, 가짜 API). 테스트 web 138개(+55), E2E 4개(T-W01·02·03·10 SCR-02 부분). 초기 JS gzip 135,121바이트(약 132KiB). **로컬 실제 API·DB 확인(사용자)**: 라싸CC 1부 저장 → [같은 날 하나 더] → 2부 자동 선택·저장, DB `rounds`에 2건(캐디피 160,000·오버피 0·나인추가 0/0, `played_on` 한국 날짜)
- [x] 2026-11-30 **라운드 추가 화면 병합·운영 확인** (PR #17): CI(Playwright 포함)·Deploy API 성공, 운영 `version` `add0341`(병합 커밋)·Worker 새 번들 `index-C8XlvrDa.js` 확인. 사용자 실기기: 라운드 저장, iOS Safari 숫자 키패드 위 상단 [저장] 보임(T-M01), 라운드 있는 골프장 삭제 = 숨김. 운영 골프장 숨김 경로 재확인으로 FR-004 운영 확인 끝
- [x] 2026-12-01 **라운드 수정 SCR-02e + 삭제 DLG-01 (FR-003, 브랜치 `feat/round-edit`)**: `/rounds/:id`. SCR-02 폼을 `RoundForm`으로 나눠 같이 씀. 처음 값 = D2(캐디피 저장값 유지, 나인추가 금액이 자동 금액과 다르면 "직접 입력함"), 이 라운드의 부는 고를 수 있고 다른 기록 부만 회색, 숨긴 골프장 "(숨김)", **바뀐 필드만 D4**(없으면 안 보냄), 409·422·404·500 표시, 토스트 "수정했어요". DLG-01: 요약·"되돌릴 수 없어요", 처음 포커스 [취소], 뒤로 가기·Esc·바깥 = 취소, [삭제]를 눌러야만 D5, 500 창 안 배너·404 "찾을 수 없어요", 토스트 "삭제했어요". 임시 홈에 오늘 기록 목록(→ SCR-02e). 테스트 web 138 → 173개(+35), E2E 4 → 7개(T-W12 추가, T-W01·02·10 SCR-02e·DLG-01 부분). 초기 JS gzip 약 136KB
- [x] 2026-12-01 **PR #19 병합 뒤 main CI 실패 수정** (브랜치 `fix/round-form-remount`): 저장 직후 [같은 날 하나 더]로 다시 들어오면 떠나는 중인 이전 폼이 재사용돼 빈 화면(느린 환경에서만, CI에서 드러남). SCR-02는 `location.key`, SCR-02e는 `id:updatedAt`으로 새로 열게 함. Deploy API는 그 CI 실패로 건너뜀(API 변경 없음)
- [x] 2026-12-01 **라운드 수정·삭제 화면 병합·운영 배포 확인** (PR #19·#20): main CI·Deploy API 성공, 운영 `version` `74496b8`(PR #20 병합 커밋), Worker 번들 `index-SFKNQgle.js`(로컬 main 빌드와 같은 해시, DLG-01·"찾을 수 없어요"·오늘 기록 문구 포함), `/rounds/1` 200, Worker 경유 `/api/rounds/1` 401. **사용자 실기기: 홈 오늘 기록 → 수정 화면, 캐디피 수정 저장 → "수정했어요"·홈 금액 갱신, DLG-01 뒤로 가기 = 취소, [삭제] → "삭제했어요"·"오늘 기록이 없어요" 모두 정상 → FR-003 운영 확인 끝**
- [x] 2026-12-01 **달력 SCR-03 + 날짜 시트 SCR-03d + E1 월 통계 API (FR-010, 브랜치 `feat/calendar`)**: E1 `GET /api/stats/monthly?month=`(`summary` + 날짜별 `days`, 두 집계 쿼리 모두 `WHERE user_id`, bigint 문자열 → 안전한 정수 확인, 평균은 shared `averagePerRound`). 화면 `/calendar?month=`: E1·D1(`month`) 동시, 칸에 환산 라운드 수·만 원 축약, [◀][▶]·좌우 밀기·제목 = 이번 달(주소 replace), 빈 날 → SCR-02, 기록 있는 날 → 시트(`&date=`, 뒤로 가기 = 닫기, 부 순서·상세·숨김 표시·모두 찬 날 추가 비활성), 행 → SCR-02e. **하단 탭 바** 추가(홈·달력·통계·설정, 토스트는 탭 바 위로), "찾을 수 없어요" → [달력으로]. shared `shiftMonth`·통계 타입. 테스트: API 193 → 205개(T-E19), web 173 → 200개(T-U06·T-W13), E2E 7 → 11개. 초기 JS gzip 약 140KB. DDL 변경 없음. **로컬 실제 API·DB·운영 실기기 확인은 남음**
- [x] 2026-12-01 **확정 후 변경 (사용자 결정): 달력을 홈으로** — SCR-01 홈을 없애고 SCR-03 달력을 `/`에(예전 `/calendar`는 `/`로 이동). [＋ 라운드 추가](오늘)는 탭 바 위에 늘 떠 있는 버튼(30초 흐름 3탭 그대로), 오늘 기록은 오늘 칸 → 시트, 골프장 0개 안내는 달력 위, 하단 탭 3개(달력·통계·설정). ui-design §2·§3.1·§4.4·§4.8·§5·§7 먼저 고침. 테스트 web 203개, E2E 12개
- [x] 2026-12-01 **달력·E1 병합·운영 배포 확인** (PR #22): main CI·Deploy API 성공, 운영 `version` `c88cf7a`(병합 커밋), Worker 경유 `/api/stats/monthly` 401(새 경로 존재), Worker 번들 `index-CXXoFPsV.js`(로컬 main 빌드와 같은 해시, 달력·시트·E1 문구 포함), `/`·`/calendar` 200. **사용자 실기기(PR #22 배포 뒤): 앱을 열면 이번 달 달력·탭 3개, 칸 라운드 수·만 원 금액, 날짜 → 시트·기기 뒤로 가기 = 닫기, 시트 → 수정 저장 → 시트로 돌아와 금액 갱신, 빈 날 → 그 날짜로 라운드 추가, [＋ 라운드 추가] 저장 토스트가 버튼을 가리지 않음 모두 정상 → FR-010 운영 확인 끝**
- [x] 2026-12-01 **통계 화면 SCR-04 (FR-011, 브랜치 `feat/stats-screen`)**: `/stats?month=`. E1 `summary`만(달력과 같은 캐시 키 → 저장·수정·삭제 뒤 무효화 반영): 총수입 32px, 캐디피·나인추가(횟수)·오버피, 라운드 수(환산 + "N건 + 나인추가 M회")·라운드당 평균(서버 반올림 값, 0건 `-`), 나인추가 0.5라운드 안내. [◀][▶]·제목 = 이번 달(주소 replace), 잘못된 `month` → 이번 달, 500 배너·[다시 시도]. 연간 탭(Should)은 숨김. 테스트 web 203 → 215개(T-W14), E2E 12 → 14개(T-W01·02 SCR-04: 한 달 최대 금액대·빈 달). 지연 로딩 조각 gzip 약 1.2KB, 초기 JS gzip 약 140KB 그대로. API·DDL 변경 없음. **운영 확인은 남음**
- [x] 2026-12-01 **통계 화면 병합·운영 배포 확인** (PR #24): main CI·Deploy API 성공, 운영 `version` `5f5df68`(병합 커밋), Worker 번들 `index-EMfQ3gue.js`·`StatsPage-DWBE7l53.js`(로컬 main 빌드와 같은 해시, "라운드당 평균"·"나인추가 1회 = 0.5라운드" 문구 포함), `/stats?month=2026-12` 200, Worker 경유 `/api/stats/monthly` 401. **사용자 실기기(PR #24 배포 뒤): [통계] 탭 → 이번 달 통계, [◀][▶] 달 이동, 총수입·라운드 수가 달력 월 합계와 같음, 라운드 수정 뒤 통계에 바로 반영 모두 정상 → FR-011 운영 확인 끝, Must 기능 구현 끝**
- [x] 2026-12-02 **Phase 3 → 4 전환 점검**: Must FR 11개 모두 운영 확인, 전체 테스트 통과(shared 21·web 215·api 205·E2E 14). **아직 전환 안 함** — 남은 것: ① 백업 2단(ADR-0006) ② T-I09 정수 집계(⬜, T-E19가 사실상 다룸) ③ T-E10 Origin PATCH·DELETE 테스트 ④ T-W01·02 자동 검사가 없는 화면(로그인·깨우기·설정·골프장·DLG-02) ⑤ SRS §6에 Must NFR 줄 없음·FR-001 등 상태 문구 낡음. T-W03 30초 사용자 측정은 Phase 4 항목
- [x] 2026-12-02 **백업 유지 결정 (사용자)**: "1인 사용인데 백업이 필요한가" → 선택지(ADR-0006 그대로 / 수동 CSV 내보내기 / Neon 6시간만) 중 **ADR-0006 그대로**
- [x] 2026-12-02 **백업 워크플로 (NFR-004·AC-N004-2, 브랜치 `ci/backup`)**: `.github/workflows/backup.yml`(매일 03:00 KST + 수동) + `.github/scripts/backup-db.sh`(postgres:17 이미지로 pg_dump → `--list` → **잡 안의 빈 postgres:17에 실제 복원** → age 암호화 → 아티팩트 90일, 평문은 `/dev/shm`에만, 요약에 행 수만). 로컬 DB·테스트 키로 성공·실패 경우 확인(T-D09 🔶), shellcheck·actionlint 통과. ADR-0006·architecture §9 변경 이력. 사용자: age 설치 완료, **키 생성·`BACKUP_AGE_RECIPIENT` 등록·개인키 보관 진행 중**
- [x] 2026-12-02 **백업 병합·운영 첫 실행** (PR #26): 키 생성·`BACKUP_AGE_RECIPIENT` 등록(사용자). Actions `Backup DB` 수동 실행 성공 — 아티팩트 `caddy-haru-20261202`(90일), 빈 DB 복원 성공, 요약 행 수 rounds 7 등, 로그에 비밀 없음 (T-D09 ✅). 매일 03:00 KST 예약 실행 시작
- [x] 2026-12-02 **첫 복원 연습 (T-D10 ✅, AC-N004-2 증거)**: 사용자가 개인키로 복호화 → 로컬 postgres:17에 복원, 행 수·제약 22·인덱스 11 모두 일치. 연습 DB·파일 정리. 다음 연습 2027-03. **→ 백업 2단 완료, 전환 점검 ① 해결**
- [x] 2026-12-02 **전환 점검 빈칸 메움 (브랜치 `test/phase4-gaps`)**: ② T-I09 `stats.int-spec.ts`(통계 SQL = 행별 합, 정수, 경계) ③ T-E10 `origin.e2e-spec.ts`(상태를 바꾸는 라우트 7개 전부 × 다른 Origin·없음, 새 라우트 누락 감지) ④ T-W01·02 `other-screens.spec.ts`(로그인·깨우기·설정·골프장 추가·수정·DLG-02·없는 주소) — **없는 주소 [홈으로] 42×18px 버그를 잡아 52px로 고침** ⑤ SRS §6 Must NFR 6줄·상태 문구 정리. 테스트 api 205 → 226, E2E 14 → 18. **Phase 3 → 4 전환 조건 충족 — 사용자 승인 대기**
- [x] 2026-12-02 **Phase 4 진입 (사용자 승인)**: PR #28 병합 뒤 main CI·Deploy API 성공, 운영 `version` `86940c8`. 전환 조건(Must 전부 구현 + 테스트 통과) 충족 → **M2(MVP) 달성**
- [x] 2026-12-02 **Phase 4 작업 (브랜치 `docs/operations`)**: T-W03 사용자 측정 10~15초 통과(AC-N001-3), 운영 문서 `docs/04-test/operations.md` 작성, 테스트 기록은 그대로 두기로(사용자 결정)
- [x] 2026-11-27 **ADR-0009 프론트 라이브러리 결정:** React Router · TanStack Query(메모리 캐시만, 저장 재시도 없음, 포커스 시 재요청 끔) · vanilla-extract · Radix Dialog + vaul. 시트 열림 = 주소 `date`, 뒤로 가기 = 닫기

## 확정된 핵심 사항 (요약)

- 사용자: 지인 캐디 몇 명, **카카오 로그인**, 데이터 **완전 분리**(골프장 목록 포함), 여러 골프장
- 기기: 거의 휴대폰 (모바일 우선, 360px), 집에서 기록 → 오프라인 불필요
- 라운드: 날짜 · **1부/2부/3부** · 골프장 · 캐디피 · 오버피 (그 외 정보 없음, 항상 18홀)
- 규칙: 같은 날짜·부 중복 금지, 미래 날짜 허용, 삭제는 확인 창, 라운드 있는 골프장은 숨기기
- 캐디피: **골프장마다 기본값 저장**, 기본값을 바꿔도 지난 기록은 그대로
- 나인추가: **1부만**, **최대 2회**, 1회당 캐디피 절반 자동(원 단위 내림, 수정 가능, 고친 금액은 유지), 통계는 따로 합계 + 1회 = **0.5라운드**
- 제외: 지출, 세액 계산, 데이터 가져오기, 부가 정보, 데이터 공유
- 세금: 연간 총액 요약만 / 비용: 무료 티어만
- 스택: React + NestJS + Neon, Cloudflare Workers(정적 자산 + `/api` 프록시, ADR-0002 개정) + Render 무료 — 첫 요청 약 1분 지연 감수, 크론 상시 기동은 일단 안 씀 (ADR-0002)
- 인증: 카카오 회원번호로 가입(이메일·동의 항목 없음), **DB 세션** 30일 슬라이딩 (ADR-0004)
- 분리: Repository 첫 인자 `userId`, 남의 ID는 404(없는 ID와 응답이 똑같음, 본문의 `golfClubId`도 404), 복합 FK, `:id` 라우트 누락 감지 테스트 (ADR-0005, api-spec §3)
- API: `/api` 아래 REST, 금액은 JSON 정수, 환산 라운드 수는 `roundHalfUnits` 정수, 에러는 `{ error: { code, message, fields?, requestId } }` (api-spec, ADR-0008)
- 백업: Neon 즉시 복원 6시간 + GitHub Actions 매일 age 암호화 `pg_dump` 90일 (ADR-0006)
- 프론트: React Router · TanStack Query · vanilla-extract(토큰에 44px 등) · Radix Dialog(DLG·시트, vaul 제외) (ADR-0009)
- 도구: Vitest 전 패키지 + Supertest, Playwright, TypeScript 6.0, Node 24, 정확한 버전 고정 (ADR-0010)
- 모노레포: pnpm workspaces, `packages/shared`에 계산식·상수·API 타입 (ADR-0007)
- ORM: **Drizzle**, 스키마 = `data-model.md` §4 DDL, 마이그레이션은 생성 SQL을 PR에서 리뷰 후 Actions에서 적용 (ADR-0003)
- 데이터: 금액은 라운드에 복사 저장(FR-007), `UNIQUE (user_id, played_on, slot)`, 골프장 숨김은 `hidden_at` + 복합 FK `RESTRICT`, 기본 골프장은 `is_default` 부분 유니크
- UI: **달력이 홈**(`/`), 하단 탭 3개(달력·통계·설정), 달력에 늘 떠 있는 [＋ 라운드 추가], 홈에서 C1·D1 미리 불러와 폼 즉시 채움, 저장 버튼은 상단 바 + 폼 하단 두 곳, 달력 칸은 만 원 축약(정확한 금액은 시트), 깨우기 화면은 1.5초 뒤부터·3분 뒤 실패, 사용 중 오버레이는 깨어난 뒤 저장을 한 번만 전송 (ui-design)
- 일정: **1개월 안 실사용** (M3 2026-12-26)
- 목적: 실사용 + 학습/포트폴리오

## 다음 할 일 (우선순위 순)

1. [x] ~~`docs/phase2-architecture` → main 병합~~ (PR #1, 2026-11-27)
2. [x] ~~모노레포 뼈대~~ (PR #2 병합, CI 통과)
3. [x] ~~첫 배포~~ (2026-11-27): Render Docker(Singapore 권장, Free) + Worker `caddy-haru` → `https://caddy-haru.eomhh99.workers.dev/api/health` 200. 카카오 Redirect URI 교체 완료(2026-11-28)
4. [x] Must 구현 (2026-12-02 끝, 권장 순서: 인증(DB·세션) → 골프장 → 라운드 → 달력·통계)
   - [x] 인증 API (PR #4 병합, 2026-11-28) — 운영에서 카카오 로그인 → B4 `id: 1` 확인 (T-D05)
   - [x] 인증 화면 (PR #6 병합, 2026-11-28): 로그인·깨우기·오버레이·가드·로그아웃. 운영 실기기 로그아웃 뒤로 가기(T-W08)·잠든 서버 깨우기(T-D08, PR #9) 확인 2026-11-29
   - [x] 골프장 API (FR-004·006·007, PR #11 병합, 2026-11-29): 스키마·C1~C4·ValidationPipe·격리 테스트(C3·C4). Neon에 마이그레이션 `0001` 적용 확인. 운영 기동은 PR #13에서 고침(아래)
   - [x] 골프장 화면 SCR-05·05f·DLG-02 (PR #12 병합, 2026-11-29): 목록·추가·수정·기본 변경·삭제 확인 창(숨김/삭제 안내), T-W11. **2026-11-29 운영 실기기 확인: 추가·수정·삭제 성공**(운영에 라운드가 없어 숨김 경로는 로컬에서만 확인, 라운드 구현 뒤 운영 재확인)
   - [x] **운영 API 기동 실패 수정** (PR #13 병합, 2026-11-29, 운영 `version` `dd0ddb9` 확인): 운영 실기기에서 골프장 저장 실패 → Render 로그 `Cannot find module '@caddy-haru/shared'`. `pnpm deploy --legacy`가 shared를 `/repo`로 가는 심볼릭 링크로만 남겨 최종 이미지에서 끊어짐. 골프장 DTO가 shared의 **값**(상수)을 처음 import해서 드러남(전에는 타입만). Render는 PR #9 이미지(`4eac88a`)를 계속 서비스 중이었고, `Deploy API`는 배포 훅 200만 보므로 성공으로 표시됨. Dockerfile에서 실제 파일로 복사 + 최종 이미지에서 `require` 확인 추가. 로컬 이미지로 기동·`/api/golf-clubs` 401 확인
   - [x] 라운드 API (FR-001·002·003·005·008, PR #15 병합, 2026-11-29): D1~D5, 격리 표 D2·D4·D5(T-E07), T-E04·13~16, T-E06·18 라운드 부분. **운영 `version` `81c1299`(병합 커밋) 확인**, Worker 경유 `/api/rounds`·`/api/rounds/1` 401 (T-D03). 로그인 상태의 실제 저장은 라운드 화면 뒤 실기기로
   - [x] 라운드 추가 화면 SCR-02 + Playwright (PR #17 병합, 2026-11-30): T-W06·07, T-W01·02·03·10 SCR-02 부분. 로컬 실제 API·DB 저장 확인(1부 → [같은 날 하나 더] → 2부). **운영 확인 끝**: 운영 `version` `add0341`(병합 커밋)·Worker 새 번들 `index-C8XlvrDa.js` 확인. 사용자 실기기: 라운드 저장, iOS Safari 숫자 키패드 위 상단 [저장] 보임(T-M01), 라운드 있는 골프장 삭제 = 숨김
   - [x] 라운드 수정 SCR-02e + 삭제 DLG-01 (FR-003, 브랜치 `feat/round-edit`, 2026-12-01): T-W12, T-W01·02·10 부분. **운영 확인 끝**(PR #19·#20, `version` `74496b8`, 사용자 실기기: 오늘 기록 → 수정 저장 → 뒤로 가기 취소 → 삭제)
   - [x] 달력 SCR-03·날짜 시트 SCR-03d + E1 API (FR-010, 브랜치 `feat/calendar`, 2026-12-01): T-E19·T-U06·T-W13, T-W01·02·10 달력 부분. "찾을 수 없어요" → [달력으로], 하단 탭 바. PR #22 병합·운영 배포 확인(`version` `c88cf7a`). **운영 확인 끝**(사용자 실기기 모두 정상)
   - [x] 통계 SCR-04 (FR-011, 브랜치 `feat/stats-screen`, 2026-12-01): T-W14, T-W01·02 통계 부분. PR #24 병합·운영 배포 확인(`version` `5f5df68`). **운영 확인 끝**(사용자 실기기 모두 정상) → 확인되면 Must 기능 구현 끝
   - [x] Phase 3 → 4 전환 점검 (2026-12-02): 남은 것 5개(위 최근 완료 참고)
   - [x] 백업(T-D09·T-D10)·전환 점검 남은 항목 ②~⑤ 모두 해결 (2026-12-02)
   - [x] Phase 4 진입 (2026-12-02, 사용자 승인)
5. [ ] **Phase 4 — 검증/배포** (M3 실사용 2026-12-26까지)
   - [x] T-W03 30초 입력 사용자 측정 (2026-12-02, 사용자): **10~15초** — AC-N001-3 통과
   - [x] 운영 문서 `docs/04-test/operations.md` (2026-12-02): 배포·확인·장애 사례, 서버 깨우기, 백업·복원(architecture §9에서 이관), 무료 티어, 지인 초대, 테스트 기록 정리, 정기 점검표
   - [x] 운영 DB 테스트 기록: **그대로 둠, 나중에 사용자가 직접 지움** (2026-12-02 사용자 결정). 지우는 순서는 operations §6.2
   - [ ] **← 다음 작업** 실사용 시작(M3 2026-12-26): 사용자가 실제 기록 시작 → 첫 지인 초대 때 **본인 외 카카오 계정 로그인 확인**(operations §6.1, 아직 미확인)
   - [ ] 정기: 매월 무료 티어·백업 확인, 분기 복원 연습(다음 2027-03) — operations §7
   - [ ] (선택) Should: FR-012 연간 그래프·FR-030 연간 요약·FR-031 CSV — 실사용 시작 뒤 우선순위 결정
6. [ ] (병행, Should) `use-cases.md`의 UC-00, UC-02 ~ UC-07 작성
7. [ ] 사용자 할 일 (구현 시작 전까지)
   - [x] 카카오 개발자 콘솔 앱 등록 (2026-11-27, **Redirect URI는 임시 주소**)
   - [x] Cloudflare·Render·Neon 계정 준비 (2026-11-27)
   - [ ] **age 키 쌍** — 2026-12-02 생성·`BACKUP_AGE_RECIPIENT` 등록 완료. 복원 연습(T-D10)도 끝남. 남은 것: 개인키 두 곳 보관 확인 뒤 원본 `~/caddy-haru-backup.key` 삭제(선택: `brew uninstall age` — 분기 복원 연습 때 다시 설치). 분기마다 복원 연습(다음 2027-03) 방법: `age-keygen -o ~/caddy-haru-backup.key` → `age-keygen -y ~/caddy-haru-backup.key | gh secret set BACKUP_AGE_RECIPIENT --repo devHyeon99/caddy-haru`(공개키만) → 개인키는 비밀번호 관리자 + 오프라인 보관 → **복원 연습(T-D10) 뒤에** 원본 삭제·`brew uninstall age` (ADR-0006). **실데이터 기록 시작 전에 반드시 완료**
   - [x] ~~**인증 배포 준비**~~ (2026-11-28 완료, Neon PG 17 Singapore, Auto-Deploy 끔 → `deploy-api.yml`): ① Neon 프로젝트(AWS Singapore, PG 17) ② GitHub Secrets `DIRECT_DATABASE_URL`(direct)·`RENDER_DEPLOY_HOOK_URL` ③ Render 환경 변수 `DATABASE_URL`(pooled `-pooler`)·`KAKAO_CLIENT_ID`·`KAKAO_CLIENT_SECRET`·`KAKAO_REDIRECT_URI`·`APP_ORIGIN`, **`PROXY_SECRET`이 Render에도 Worker와 같은 값인지 확인**(없으면 `/api/health` 외 전부 403) ④ Render Auto-Deploy 끄기 ⑤ 병합 후 Actions `Deploy API` 성공 확인 → 실기기 로그인(T-D05)
   - [x] (2026-11-28 완료) Worker 첫 배포 뒤 카카오 Redirect URI를 `https://caddy-haru.eomhh99.workers.dev/api/auth/kakao/callback`으로 바꾸기
8. [ ] 구현 1주차에 확인: ~~Drizzle 버전 고정, Render 배포 훅·자동 배포 끄기, 카카오 동의 항목 없이 로그인, Worker 프록시 302·여러 `Set-Cookie`~~ (2026-11-28 모두 확인, T-D01·02·04·05). 남은 것: 카카오 로그인 버튼 가이드 원문 대조(가이드 값으로 구현함). ~~iOS 키패드 위 저장 버튼~~ (2026-11-30 실기기 확인, T-M01)

## 막힌 것 / 사용자 결정 필요

- 없음

## 설계 단계에서 정할 것

- ~~데이터 백업 방식 (AC-N004-2)~~ → ADR-0006 결정 완료
- ~~ORM (ADR-0003)~~ → Drizzle 결정 완료
- ~~무료 티어 한도 검증 (AC-N007-1)~~ → ADR-0002에 기록 완료. Workers 정적 자산 한도는 첫 배포 때 재확인

## 단계 전환 체크리스트

- Phase 0 → 1: 헌장의 목적·범위·성공 기준이 "확정" — ✅
- Phase 1 → 2: SRS의 Must 요구사항 전부 "확정", open-questions에 Must 관련 미해결 없음 — ✅
- Phase 2 → 3 (2026-11-27): ✅ **통과**
  - ✅ 설계 문서 4종 작성: architecture · data-model · api-spec · ui-design
  - ✅ 4종 상태 "확정" (2026-11-27 사용자 승인)
  - ✅ 기술 스택 ADR (ADR-0002, ORM ADR-0003, 인증·분리·백업·모노레포·에러 ADR-0004~0008)
  - ✅ Must 요구사항 전부 설계에 연결 (SRS §6 "설계 문서" 칸 11개 모두 채움)
  - ✅ open-questions 미해결 0개
  - ⬜ (구현 전 준비, 전환 조건은 아님) 사용자 계정·카카오 앱 등록·age 키 · ✅ 프론트 라이브러리 결정(ADR-0009)
- Phase 3 → 4 (2026-12-02): ✅ **통과** — Must FR 11개 운영 확인, Must NFR 6개 §6 연결, `pnpm check`·Playwright 통과, 백업 2단·복원 연습 완료, test-plan 남은 ⬜·🔶는 Should(T-E06 E2·F1, T-E20)와 Phase 4 항목(T-W03)뿐 (사용자 승인)
- Phase 4 → 실사용(M3): ✅ T-W03 30초 측정 통과(10~15초) · ✅ 운영 문서 작성 · ⬜ 사용자가 실데이터 기록 시작
