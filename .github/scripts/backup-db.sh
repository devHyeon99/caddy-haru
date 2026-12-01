#!/usr/bin/env bash
# shellcheck disable=SC2016 # pg() 명령 문자열의 $PGURL은 컨테이너 안에서 푼다
# DB 백업 2단 — pg_dump → 아카이브 검사 → 빈 DB에 복원해 보기 → age 암호화 (ADR-0006, architecture §9, NFR-004·AC-N004-2)
#
# 환경 변수
#   SOURCE_DATABASE_URL   백업할 DB (운영: Neon direct 연결 DIRECT_DATABASE_URL)
#   RESTORE_DATABASE_URL  복원 검사용 빈 DB (워크플로: postgres:17 서비스 컨테이너)
#   AGE_RECIPIENT         age 공개키 (BACKUP_AGE_RECIPIENT). 개인키는 GitHub에 없다
#   OUT_FILE              암호화된 결과 파일 경로 (*.dump.age)
#   PG_IMAGE              pg 도구 이미지 (기본 postgres:17 — Neon과 같은 주 버전)
#   PG_DOCKER_NETWORK     pg 도구 컨테이너의 네트워크 (기본 host)
#
# 규칙: 평문 덤프는 메모리(/dev/shm)에만 잠깐 두고 끝나면 지운다. 로그·요약에는 테이블별 행 수만 쓴다.
set -euo pipefail

: "${SOURCE_DATABASE_URL:?SOURCE_DATABASE_URL 없음}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL 없음}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT 없음 — 시크릿 BACKUP_AGE_RECIPIENT를 등록하세요}"
: "${OUT_FILE:?OUT_FILE 없음}"
PG_IMAGE="${PG_IMAGE:-postgres:17}"
PG_DOCKER_NETWORK="${PG_DOCKER_NETWORK:-host}"

case "$AGE_RECIPIENT" in
  age1*) ;;
  *) echo "::error::AGE_RECIPIENT가 age 공개키(age1...) 형식이 아닙니다"; exit 1 ;;
esac

work_dir="/dev/shm"
[ -d "$work_dir" ] || work_dir="$(mktemp -d)"
plain="$(mktemp "$work_dir/caddy-haru.XXXXXX")"
trap 'rm -f "$plain"' EXIT

# pg 도구는 컨테이너로 실행한다. 연결 문자열은 인자가 아니라 환경 변수로 넘긴다(프로세스 목록에 안 보이게)
# 명령 문자열의 $PGURL은 컨테이너 안의 sh가 푼다 → 작은따옴표가 맞다 (맨 위 SC2016)
pg() {
  local url="$1"
  shift
  docker run --rm -i --network "$PG_DOCKER_NETWORK" -e "PGURL=$url" -e PGCONNECT_TIMEOUT=30 \
    "$PG_IMAGE" sh -c "$*"
}

echo "1/4 pg_dump"
pg "$SOURCE_DATABASE_URL" 'exec pg_dump --format=custom --no-owner --no-privileges --dbname="$PGURL"' >"$plain"

echo "2/4 아카이브 검사 (pg_restore --list)"
entries=$(pg "$RESTORE_DATABASE_URL" 'exec pg_restore --list' <"$plain" | grep -cv '^;')
echo "목차 항목 ${entries}개"

echo "3/4 빈 DB에 복원해 보기"
pg "$RESTORE_DATABASE_URL" \
  'exec pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname="$PGURL"' <"$plain"

# 테이블별 행 수 (데이터 내용은 쓰지 않는다)
counts=$(pg "$RESTORE_DATABASE_URL" "exec psql \"\$PGURL\" -X -A -t -F ' | ' -v ON_ERROR_STOP=1 -c \"
  SELECT table_schema || '.' || table_name,
         (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
  FROM information_schema.tables
  WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')
  ORDER BY 1\"")

echo "4/4 age 암호화"
age -r "$AGE_RECIPIENT" -o "$OUT_FILE" "$plain"

size=$(wc -c <"$OUT_FILE" | tr -d ' ')
summary="### DB 백업
- 파일: \`$(basename "$OUT_FILE")\` (${size}바이트, age 암호화)
- 아카이브 목차 ${entries}개, 빈 DB에 복원 성공

| 테이블 | 행 수 |
|---|---|
$(printf '%s\n' "$counts" | sed 's/^/| /; s/$/ |/')"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf '%s\n' "$summary" >>"$GITHUB_STEP_SUMMARY"
fi
printf '%s\n' "$summary"
