# 세션 로그: 라운드 수정 SCR-02e · 삭제 확인 창 DLG-01 (FR-003)

> 날짜: 2026-12-01 · 단계: Phase 3

## 목표
ui-design §4.6·§4.7대로 라운드 수정 화면(SCR-02e)과 삭제 확인 창(DLG-01)을 만든다. API(D2·D4·D5)는 PR #15에서 이미 배포됨.

## 한 일
- `apps/web/src/features/rounds/`
  - `RoundForm.tsx`: SCR-02 폼을 떼어 추가·수정이 같이 씀. 수정은 `original`(D2)을 받아 부 자동 선택 안 함, 그날 D1에서 이 라운드를 빼고 사용 중 표시, 숨긴 골프장 "(숨김)" 옵션, D4, [라운드 삭제] → DLG-01(기록 항목 하나), "버릴까요?"는 주소가 바뀌는 이동에만
  - `EditRoundPage.tsx`: `/rounds/:id` — D2·C1, 404·잘못된 `:id` → "라운드를 찾을 수 없어요" + [홈으로]
  - `DeleteRoundDialog.tsx`: DLG-01(Radix Dialog, 처음 포커스 [취소], 요청 중 닫기 막음, 500 배너·404)
  - `round-form.ts`: `formValuesFromRound`(직접 입력 판단), `toUpdateRequest`(바뀐 필드만, 나인추가 금액 규칙), `usedSlots(…, exceptId)`, `parseRoundId`, `toDeleteErrorView`, `ROUND_NOT_FOUND` 처리
  - `api.ts`: `useRound`(D2)·`updateRound`(D4)·`deleteRound`(D5), `applyUpdatedRound`(옛 날짜·새 날짜 캐시), `applyDeletedRound`(그날 D1에서 바로 빼기)
  - `NewRoundPage.tsx`는 `RoundForm`을 쓰는 얇은 화면으로
- `query-keys.ts`에 `round(id)` = `['rounds', { id }]`(골프장 변경 무효화에 함께 걸림), `paths.ts`에 `roundPath`
- `button.css.ts`에 `danger`(DLG-01 [삭제])·`dangerOutline`([라운드 삭제])
- 임시 홈에 오늘 기록 목록 → SCR-02e (달력 전까지 유일한 진입 경로)
- 1·2·3부가 모두 찬 날 안내를 부를 직접 골랐을 때도 보이게(전에는 저장만 꺼지고 문구가 없을 수 있었음)
- 테스트: web 138 → 173개(`round-edit-form.test.ts` 16, `round-edit-screens.test.tsx` 19), Playwright 4 → 7개(`round-edit.spec.ts` 3). `e2e/fake-api.ts`에 D2·D4·D5 추가. `pnpm check` 통과
- 초기 JS gzip 136,064바이트(약 133KiB, 기준 200KB 이하)
- 로컬 E2E: 사용자가 띄운 Vite(5173)가 Vite 8 명령 잠금을 잡고 있어 Playwright 서버가 안 떴음 → 그 서버는 두고 5179에 `--bypass-lock`으로 따로 띄워 실행 후 종료

## 변경된 문서/파일
- `apps/web/src/features/rounds/*`, `apps/web/src/features/home/*`, `apps/web/src/shared/{api/query-keys.ts,ui/button.css.ts}`, `apps/web/src/app/routes.tsx`, `apps/web/e2e/{fake-api.ts,round-edit.spec.ts}`
- `docs/02-design/ui-design.md` 변경 이력, `docs/04-test/test-plan.md`(T-W12 추가, T-W01·02·10), `docs/01-requirements/srs.md` §6, `docs/PROGRESS.md`

## 결정 사항
- (ui-design 변경 이력, 명확화) 나인추가 금액 전송 규칙, 바뀐 것 없으면 D4 안 보냄, "찾을 수 없어요"는 달력 전까지 [홈으로], 임시 홈 오늘 기록, 삭제 버튼 스타일·간격, DLG-01 실패 처리. 구조·동작 변경 없음 → ADR 없음

## 새로 생긴 질문
- 없음

## 다음 세션에 넘길 것
- ~~PR 병합 → 운영 확인~~ (완료, 아래 "병합 뒤 운영 확인")
- (참고) 로컬에서 `pnpm dev`가 켜져 있으면 `pnpm test:e2e`가 Vite 잠금으로 실패한다. 개발 서버를 끄거나 5179에 `--bypass-lock`으로 먼저 띄우면 재사용됨
- 다음 작업: 달력 SCR-03·SCR-03d (FR-010)

## 병합 뒤 main CI 실패 → 수정 (2026-12-01)
- PR #19 CI는 통과했는데 병합 커밋(`c091af3`)의 main CI에서 `round-screens.test.tsx` "저장 → 토스트 [같은 날 하나 더]"가 실패(주소는 `/rounds/new`인데 화면이 비어 있음). `Deploy API`는 CI 실패로 건너뜀(이번 변경은 화면만이라 API 영향 없음)
- 원인: 저장 뒤 홈으로 가는 화면 전환이 아직 그려지기 전에 [같은 날 하나 더]로 다시 들어오면 React가 두 전환을 한 번에 그려, "떠나는 중"(null을 그림) 상태인 이전 폼 컴포넌트를 그대로 재사용했다. CI 러너처럼 느릴 때만 생김(로컬에서 동시 실행 부하를 걸면 12번 중 5번 재현). 실제 느린 휴대폰에서도 빈 화면이 될 수 있는 버그
- 수정: SCR-02는 기록 항목(`location.key`)마다 새로 열고, SCR-02e 폼은 `id:updatedAt`을 key로 해 저장 뒤 재사용하지 않게. 같은 부하로 14번 모두 통과, `pnpm check`·E2E 7개 통과

## 병합 뒤 운영 확인 (2026-12-01)
- PR #20 병합(`74496b8`) → main CI·Deploy API 성공
- API: Render 직접·Worker 경유 `/api/health` 모두 `version` `74496b8`. Worker 경유 `/api/rounds/1`·`/api/rounds?date=` 401(로그인 안 함)
- 웹: 운영 `index.html`이 `index-SFKNQgle.js`를 줌 = 로컬 main 빌드와 같은 해시, "라운드를 삭제할까요?"·"라운드를 찾을 수 없어요"·"오늘 기록이 없어요" 문구 포함. `/`·`/rounds/1`·`/rounds/new` 200(SPA 폴백)
- 사용자 실기기(T-W12): ① 홈 오늘 기록 행 → 수정 화면 ② 캐디피 수정 저장 → "수정했어요"·홈 금액 갱신 ③ [라운드 삭제] 뒤 기기 뒤로 가기 → 창만 닫힘 ④ [삭제] → "삭제했어요"·"오늘 기록이 없어요" — 모두 정상. **FR-003 운영 확인 끝**
