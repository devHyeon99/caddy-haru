# 운영 문서

> 상태: 초안 · 최종 수정일: 2026-12-02
> 대상: 캐디하루를 실제로 운영하는 사람(지금은 사용자 본인). 설계 근거는 `architecture.md` §5·§8·§9, ADR-0002·0006에 있고, 이 문서는 **할 일과 순서**만 적는다.
> 관련: NFR-002·004·007, AC-N004-2, AC-N007-1, test-plan §6(T-D)

## 1. 구성 한눈에

```mermaid
flowchart LR
  P[휴대폰 브라우저] -->|화면·/api| W["Cloudflare Worker<br/>caddy-haru.eomhh99.workers.dev"]
  W -->|/api/* 프록시| R["Render 무료<br/>caddy-haru.onrender.com"]
  R --> N[(Neon PostgreSQL 17<br/>Singapore)]
  GH["GitHub Actions<br/>CI · Deploy API · Backup DB"] -->|마이그레이션·pg_dump| N
  GH -->|배포 훅| R
  CF["Workers Builds<br/>(Git 연동)"] -->|main → 프로덕션| W
```

| 서비스 | 주소·이름 | 역할 |
|---|---|---|
| Cloudflare Worker | `https://caddy-haru.eomhh99.workers.dev` (Worker `caddy-haru`) | 화면(정적 자산) + `/api/*` 프록시 |
| Render | `https://caddy-haru.onrender.com` (무료 서비스 1개) | NestJS API (Docker) |
| Neon | 프로젝트 1개, PG 17, AWS Singapore | DB |
| GitHub | `devHyeon99/caddy-haru` (공개) | 코드·CI·배포·백업 |
| 카카오 개발자 콘솔 | 앱 1개, Redirect URI = 운영 주소 | 로그인 |

**비밀 값은 이 문서에 쓰지 않는다.** 이름과 위치만: `architecture.md` §8.1 표.

## 2. 배포

### 2.1 순서 (PR 병합만 하면 자동)
1. PR을 main에 병합한다.
2. **화면**: Workers Builds가 main을 빌드해 `wrangler deploy` (PR 브랜치는 Preview만, 프로덕션 불변).
3. **API**: main의 `CI`가 성공하면 `Deploy API`가 돈다 → 마이그레이션(`DIRECT_DATABASE_URL`) → Render 배포 훅.
4. 2~3분 뒤 아래 §2.2로 확인한다.

### 2.2 배포 확인 (T-D03)
- **API**: `Deploy API` 성공 표시만 믿지 않는다(배포 훅 응답만 본다, 2026-11-29 기동 실패를 놓친 적 있음). **`version`이 병합 커밋인지** 본다.
  ```bash
  curl -s https://caddy-haru.eomhh99.workers.dev/api/health
  ```
  응답의 `version` = `git log -1 --format=%h origin/main`. 잠든 서버면 첫 응답에 약 1분 걸린다.
- **화면**: 운영 `index-*.js` 이름 = 로컬 main 빌드(`pnpm --filter @caddy-haru/web build` → `apps/web/dist/assets/index-*.js`).
  ```bash
  curl -s https://caddy-haru.eomhh99.workers.dev/ | grep -o 'assets/index-[^"]*\.js'
  ```
- 새 API 경로를 추가했으면 Worker 경유로 401(로그인 안 한 요청)이 나오는지 본다. 404면 새 이미지가 안 떴다.
- 마지막으로 휴대폰에서 바뀐 화면을 한 번 써 본다.

### 2.3 배포가 안 됐을 때
| 증상 | 먼저 볼 곳 | 지난 사례 |
|---|---|---|
| `version`이 예전 커밋 | Render 대시보드 → Events·Logs | 2026-11-29 `Cannot find module '@caddy-haru/shared'` → Render가 이전 이미지를 계속 서비스 (PR #13) |
| `Deploy API`가 건너뜀 | main의 `CI` 결과 | 2026-12-01 main CI 실패로 배포 건너뜀 (PR #20에서 고침) |
| 마이그레이션 실패 | `Deploy API` 로그 | 마이그레이션은 expand–contract(architecture §8.2). 되돌릴 때는 §4.1 Neon 복원 |
| 화면이 안 바뀜 | Cloudflare 대시보드 → Workers Builds | `index.html`은 매번 새로 확인(`max-age=0, must-revalidate`)하므로 보통 새로고침이면 된다. 해시 이름 파일(`/assets/*`)만 1년 캐시 |

## 3. 서버가 잠들었을 때 (NFR-002)
- Render 무료는 15분 쉬면 잠든다. 첫 요청에 약 1분(최대 3분) → 앱이 "서버를 깨우는 중이에요" 화면을 보여 주고 자동으로 다시 시도한다(정상 동작).
- 3분이 넘으면 "서버가 응답하지 않아요" + [다시 시도]. 그래도 안 되면 Render 대시보드에서 서비스 상태를 본다.
- 크론으로 계속 깨우지 않는다(ADR-0002 규칙 6). 깨우는 요청이 DB까지 건드리면 Neon 한도를 넘는다.

## 4. 백업 · 복원 (NFR-004, ADR-0006)

| 단 | 무엇 | 언제 쓰나 |
|---|---|---|
| 1단 | Neon 즉시 복원(변경 이력 6시간) | 방금 잘못 지웠거나 잘못된 마이그레이션 |
| 2단 | GitHub Actions `Backup DB` 매일 03:00 KST, age 암호화, 90일 | 6시간이 지난 실수, Neon 사고 |

**개인키**: `~/caddy-haru-backup.key`는 복원 연습 뒤 지우고, 비밀번호 관리자 + 오프라인 사본에만 둔다. **잃어버리면 2단 백업은 못 푼다.**

### 4.1 6시간 안: Neon 즉시 복원 (약 10분)
1. Neon 콘솔 → 프로젝트 → Branches → 루트 브랜치 → Restore.
2. 가능하면 먼저 **그 시각으로 새 분기를 만들어** 데이터를 확인한 뒤 루트를 복원한다.
3. 복원 뒤 앱에서 해당 날짜 기록을 확인한다.

### 4.2 그 이전: 매일 백업에서 복원 (약 30분)
1. Actions → `Backup DB` → 원하는 날짜 실행 → 아티팩트 이름 확인. 또는:
   ```bash
   gh run list --workflow backup.yml --limit 10
   ```
2. 내려받기 (암호화된 파일):
   ```bash
   gh run download <실행 ID> -n caddy-haru-YYYYMMDD -D ~/caddy-haru-restore
   ```
3. 개인키를 비밀번호 관리자에서 임시 파일로 꺼낸다(예: `~/caddy-haru-backup.key`).
4. **먼저 로컬에서 확인** — 새 DB에 풀어 넣기(평문 파일을 남기지 않게 파이프):
   ```bash
   docker exec caddy-db-1 createdb -U caddy_haru restore_check
   ```
   ```bash
   age -d -i ~/caddy-haru-backup.key ~/caddy-haru-restore/caddy-haru-YYYYMMDD.dump.age | docker exec -i caddy-db-1 pg_restore -U caddy_haru --no-owner --no-privileges --exit-on-error --single-transaction -d restore_check
   ```
5. 운영에 되돌리려면: Neon에 **새 분기**를 만들고 같은 방식으로 그 분기의 direct 연결 문자열에 `pg_restore` → 확인 → Render `DATABASE_URL`(pooled)·GitHub `DIRECT_DATABASE_URL`을 새 분기로 바꾼다. 루트를 직접 덮어쓰지 않는다.
6. 끝나면 `restore_check` DB, 내려받은 폴더, 임시 개인키 파일을 지운다.

### 4.3 복원 연습 — 분기마다 (AC-N004-2 증거)
- **다음: 2027-03** (첫 연습 2026-12-02, T-D10). 이후 6월·9월·12월.
- §4.2의 1~4, 6을 그대로 하고, 행 수가 그 실행의 잡 요약(테이블별 행 수)과 같은지 본다.
- 결과를 `docs/05-sessions/`에 남기고 test-plan T-D10에 한 줄 추가한다.

### 4.4 백업이 멈췄을 때
- 실패하면 GitHub이 메일을 보낸다 → 잡 로그에서 몇 번째 단계(1/4~4/4)인지 본다.
  - 1/4 `pg_dump` 실패: `DIRECT_DATABASE_URL`이 바뀌었는지(Neon 비밀번호 재설정 등)
  - 4/4 전에 "AGE_RECIPIENT" 오류: `BACKUP_AGE_RECIPIENT` 시크릿
- **공개 저장소는 60일 동안 커밋 등 활동이 없으면 예약 실행이 꺼진다.** GitHub 경고 메일을 받으면 Actions → `Backup DB` → Enable workflow. 꺼졌는지 확인:
  ```bash
  gh workflow list
  ```
- 수동 실행(언제든):
  ```bash
  gh workflow run backup.yml --ref main
  ```

## 5. 무료 티어 확인 (NFR-007, AC-N007-1)
한 달에 한 번, 각 대시보드에서 사용량을 본다. 한도와 예상치는 ADR-0002 표.

| 서비스 | 볼 곳 | 한도 | 넘으면 |
|---|---|---|---|
| Render | Workspace → Billing·Usage | 월 750 인스턴스 시간, **무료 서비스 1개만** | 그 달 남은 기간 정지 |
| Neon | Project → Usage | 월 100 CU-시간, 저장 1GB, 전송 5GB | 다음 결제 주기까지 DB 정지 |
| Cloudflare | Workers → `caddy-haru` → Metrics | 하루 10만 요청(`/api/*`만 셈) | 그날 남은 시간 오류(한국 오전 9시 초기화) |
| GitHub Actions | 공개 저장소 | 무료 | — |

- Neon CU-시간이 예상(약 20/월)보다 빠르게 늘면: 무언가 DB를 계속 깨우는 것(§3 규칙 위반)을 의심한다.
- Render 무료 서비스를 하나 더 만들지 않는다(같은 워크스페이스 750시간을 나눠 씀).

## 6. 사용자 · 데이터

### 6.1 지인 캐디 초대
1. 운영 주소 `https://caddy-haru.eomhh99.workers.dev`를 보낸다. 홈 화면에 추가해 쓰면 편하다.
2. 지인은 [카카오 로그인]만 누르면 계정이 생긴다(동의 항목은 회원번호뿐, AC-040-1). 데이터는 사람마다 완전히 분리된다(NFR-003).
3. 첫 지인이 로그인할 때 같이 확인한다: 카카오 오류 화면(KOE로 시작하는 코드)이 나오면 카카오 개발자 콘솔에서 앱 상태·카카오 로그인 활성화·Redirect URI를 본다. **본인이 아닌 카카오 계정의 로그인은 아직 확인하지 않았다** (T-D05는 본인 계정).
4. 첫 사용 안내: 설정 → 골프장 등록(기본 캐디피) → 달력 [＋ 라운드 추가].

### 6.2 테스트 기록 정리 (사용자가 나중에 직접)
- 2026-12-02 기준 운영 DB에 개발 중 넣은 기록이 있다(라운드 7건·골프장 2개). 두어도 동작·백업에는 문제없다.
- 다만 **통계·연간 합계에 섞이므로** 실제 기록을 쌓기 전에 지우는 편이 헷갈리지 않는다. 테스트로 넣은 날짜를 기억해 두면 좋다.
- 지우는 순서: 달력 → 그 날짜 → 행 → [라운드 삭제]. 골프장은 **라운드를 먼저 다 지운 뒤** 설정에서 삭제해야 완전히 지워진다(라운드가 남아 있으면 숨김만 됨, AC-004-4). 같은 이름을 다시 쓰고 싶으면 숨김이어도 괜찮다(Q-026).
- 실수로 지우면 6시간 안에는 §4.1로 되돌릴 수 있다.

## 7. 정기 점검표

| 주기 | 할 일 |
|---|---|
| 배포할 때마다 | §2.2 `version`·번들 확인 |
| 매월 1회 | §5 무료 티어 사용량, `gh workflow list`로 `Backup DB` active, 최근 백업 성공 |
| 분기마다 | §4.3 복원 연습 (다음 2027-03) |
| 60일 경고 메일 | §4.4 Enable workflow |

## 변경 이력
- 2026-12-02 작성: 배포·확인·장애 사례, 서버 깨우기, 백업·복원 절차(architecture §9에서 이관), 무료 티어 확인, 지인 초대, 테스트 기록 정리, 정기 점검표
