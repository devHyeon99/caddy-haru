# 세션 로그: 달력 SCR-03 · 날짜 시트 SCR-03d + E1 월 통계 API

> 날짜: 2026-12-01 · 단계: Phase 3

## 목표
달력 화면(SCR-03)과 날짜 상세 시트(SCR-03d)를 구현한다 (FR-010). 화면이 쓰는 E1(`GET /api/stats/monthly`)이 아직 없어 API부터 함께 만든다.

## 한 일
- **E1 API** (`apps/api/src/stats/`): `month` 필수 DTO(REQUIRED·INVALID_FORMAT·OUT_OF_RANGE·UNKNOWN_FIELD), Repository 월 합계·날짜별 합계 두 쿼리(`rounds.user_id = $userId`, 기간 `[월초, 다음 달 초)`), Service에서 bigint 문자열 → `Number.isSafeInteger` 확인, 평균은 shared `averagePerRound`(0건 null)
- shared: `MonthlyStatsResponse`·`IncomeSummary`·`MonthlyStatsDay` 타입, `shiftMonth`
- **SCR-03 달력** (`apps/web/src/features/calendar/`): 7열 표(칸 46×60), 환산 라운드 수 + 만 원 축약, 월 합계, [◀][▶]·좌우 밀기·제목(이번 달), 범위 끝 버튼 비활성, E1 받기 전 칸 비활성, 실패 배너 + [다시 시도], C1 미리 불러오기
- **SCR-03d 시트**: Radix Dialog 바텀 시트(최대 80vh, 손잡이 모양만), 주소 `date` = 열림, 뒤로 가기·[✕]·Esc·바깥 = 닫기, 행(부·골프장·합계·캐디피·나인추가·오버피, 숨김) → SCR-02e, [＋ 이 날 라운드 추가](모두 찬 날 비활성 + 안내)
- **하단 탭 바**(`shared/ui/TabBar.tsx`)를 홈·달력·통계·설정에. 토스트는 탭 바 위로(`body:has([data-tab-bar])`)
- "라운드를 찾을 수 없어요" 버튼 [홈으로] → [달력으로]
- (사용자 결정 뒤) 달력을 홈 `/`로 옮기고 임시 홈(`features/home`) 삭제, 떠 있는 [＋ 라운드 추가]·골프장 0개 안내 추가, 탭 3개. 예전 `/calendar`는 쿼리 그대로 `/`로
- 테스트: API E2E `stats.e2e-spec.ts` 12개(실제 PG), web `calendar.test.ts` 9 · `calendar-screens.test.tsx` 21, Playwright `calendar.spec.ts` 5. 전체 shared 21 · web 203 · api 205 · E2E 12 통과, `pnpm check` 통과
- 360px 스크린샷으로 와이어프레임과 비교(달력·시트)

## 변경된 문서/파일
- `docs/02-design/ui-design.md` — **달력 = 홈**(§2·§3.1·§4.4·§4.8·§5·§7), 변경 이력(탭 바·달 이동 replace·시트 기록 항목·빈 날 캐시 채우기 등), §8 칸 금액 폭 확인 완료
- `docs/02-design/api-spec.md` — 변경 이력(E1 검증 코드 명확화)
- `docs/04-test/test-plan.md` — T-U06·T-E19 통과, T-W13 추가, T-E06·18·T-W01·02·10 갱신
- `docs/01-requirements/srs.md` — §6 FR-010·011·007·008
- `docs/PROGRESS.md`

## 결정 사항
- **달력을 홈으로 (사용자 결정, ui-design 확정 후 변경)**: 사용자가 "제일 메인인 달력이 왜 따로 탭에 있나"를 지적. 설계(2026-11-27)는 홈을 입력 중심(요약·[라운드 추가]·오늘 기록)으로 두고 달력을 탭으로 뒀으나, SRS에 첫 화면 요구는 없었다. SCR-01을 없애고 달력을 `/`에, [＋ 라운드 추가]는 탭 바 위에 떠 있게 해 30초 흐름 탭 수를 지킴. 하단 탭 3개
- 달 이동은 주소 replace(뒤로 가기가 달마다 쌓이지 않게). 설계 범위 안의 구현 세부라 ADR 없이 ui-design 변경 이력에 기록
- 하단 탭 바를 달력과 함께 넣음(설계에 이미 있던 요소)

## 새로 생긴 질문
- 없음

## 다음 세션에 넘길 것
- ~~PR 병합 → 운영 확인~~ → 2026-12-01 완료: PR #22 병합, 운영 `version` `c88cf7a`·Worker 번들 = 로컬 main 빌드, 사용자 실기기 모두 정상(FR-010 운영 확인 끝)
- 다음 작업: 통계 SCR-04 (FR-011) — E1은 준비됨. 홈 요약은 달력 월 합계로 대체
