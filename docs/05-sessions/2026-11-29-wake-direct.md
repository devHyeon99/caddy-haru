# 세션 로그: 잠든 Render 깨우기 버그 (NFR-002)

> 날짜: 2026-11-29 · 단계: Phase 3

## 목표
인증 화면 배포(PR #6) 뒤 운영에서 "서버 깨우는 중" 화면이 끝나지 않는 문제의 원인을 찾고 고친다.

## 한 일
- 사용자 제보: 오래 쉰 뒤 운영 접속 → 깨우기 화면만 계속, `/api/health` 502 반복. Worker 로그: `wallTimeMs` 194~243, 응답 502(Render의 502 페이지)
- 확인: 00:42:30~00:44:09 Worker 경유 요청은 계속 502. 00:44 Render 주소로 직접 curl → 13초 뒤 200(가동 7초) → 이후 Worker 경유도 0.6초 200
- 재현 테스트(17분 무요청 뒤, 01:15): Worker와 같은 헤더로 직접 요청 → 403 0.09초, 헤더 없이 → 12.7초 뒤 200(가동 6초). 깨어난 뒤 헤더별 시험: `cf-connecting-ip`가 있으면 항상 403(Render 앞단 Cloudflare의 위조 헤더 차단) → Worker 상황은 curl로 재현 불가, 원인 미확정
- 수정(사용자 승인): `server-wake.ts`에서 A1이 실패하면 `https://caddy-haru.onrender.com/api/health`로 직접 `no-cors`·`credentials: 'omit'` 요청(운영 빌드만, 동시에 하나만). 단위 테스트 4개 추가

## 변경된 문서/파일
- `apps/web/src/shared/api/server-wake.ts`, `server-wake.test.ts`
- `docs/02-design/architecture.md` §5.3, `docs/03-decisions/ADR-0002-tech-stack.md` 개정, `docs/04-test/test-plan.md` T-D08, `docs/PROGRESS.md`

## 결정 사항
- ADR-0002 개정: 잠든 Render는 브라우저가 직접 깨운다

## 새로 생긴 질문
- 없음 (원인은 미확정으로 기록)

## 다음 세션에 넘길 것
- 배포 뒤 T-D08 재확인: 17분 이상 아무도 접속하지 않은 뒤 운영 접속 → 1분 안에 로그인 화면
