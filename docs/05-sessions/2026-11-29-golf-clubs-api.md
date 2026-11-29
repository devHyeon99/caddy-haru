# 세션 로그: 골프장 API (FR-004·006·007)

> 날짜: 2026-11-29 · 단계: Phase 3

## 목표
골프장 C1~C4 API와 DB 스키마, 공통 입력 검증(ValidationPipe·INVALID_JSON), 격리 테스트를 만든다. 화면은 다음 PR.

## 한 일
- 범위 결정(사용자): 이번 PR은 **API만**. 골프장 삭제·숨기기(Q-018) 개념 설명 후, `rounds` 테이블을 함께 만들어 C4를 지금 테스트하기로 진행
- Playwright 개념 설명(Vitest·jsdom과 차이, E2E 뜻) → **라운드 화면 만들 때 설치**(사용자 결정)
- 마이그레이션 `0001_golf_clubs_rounds.sql`: data-model §4 DDL과 같음(제약 16개·인덱스 7개)
- 전역 `ValidationPipe`: class-validator 0.15.1 + class-transformer 0.5.1. 규칙 데코레이터(`Required`·`Optional`(null은 거부)·`IntInRange`·`TrimmedText`(코드 포인트로 글자 수)·`Bool`), 필드 코드 우선순위, 본문이 객체가 아니면 400, 경로·쿼리 숫자 자동 변환 끔
- 예외 필터: `fields` 출력, body-parser 오류 → `INVALID_JSON`(미들웨어보다 먼저라 요청 ID를 필터에서 붙임)
- 골프장 모듈: Repository(첫 인자 `userId`, 보이는 골프장 = `hidden_at IS NULL`), Service(409 변환, 빈 PATCH 400, 404 통일), Controller(201 + Location, C4 200 + `result`)
- 테스트: `golf-clubs-rounds.int-spec.ts`(T-I01~08·10), `golf-clubs.e2e-spec.ts`(C1~C4·T-E05·07·격리), E2E 도우미를 `test/support/http.ts`로 분리
- 버그 발견: Nest `ValidationPipe(transform: true)`가 경로 `"01"`을 숫자 1로 바꿔 `ParseIdPipe`를 우회 → `transformPrimitive` 끔

## 변경된 문서/파일
- `apps/api/src/database/schema.ts`, `apps/api/drizzle/0001_*`, `apps/api/src/golf-clubs/*`, `apps/api/src/common/{validation,pipes,db-errors.ts,errors.ts,filters}`, `apps/api/src/app.module.ts`
- `packages/shared/src/api/golf-club.ts`, `error.ts`(`ApiFieldError`)
- `apps/api/test/*` (새 테스트 2개, 도우미 분리)
- `docs/04-test/test-plan.md`, `docs/02-design/api-spec.md`·`data-model.md` 변경 이력, `docs/03-decisions/ADR-0010` 변경 이력, `docs/01-requirements/srs.md` §6, `docs/PROGRESS.md`

## 결정 사항
- ADR-0010 변경 이력: 입력 검증 = class-validator + class-transformer (architecture §3.2 그대로)
- `rounds` 테이블을 골프장 PR에서 먼저 생성 (DDL 변경 없음)
- 라운드 화면 작업 때 Playwright 설치

## 새로 생긴 질문
- 없음

## 다음 세션에 넘길 것
- PR 병합 뒤 Actions `Deploy API`가 마이그레이션 `0001`을 Neon에 적용했는지 확인
- 골프장 화면 SCR-05f·DLG-02 (ui-design 참고, C4 결과 안내)
- 남은 한계: C4의 "확인 후 삭제 사이에 라운드가 생기는" 경쟁 경로(FK 위반 → 숨기기)는 코드만 있고 자동 테스트는 없음
