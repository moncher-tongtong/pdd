#!/usr/bin/env bash
# 올려서 운영할 서버가 뜨고 답하고 꺼지는지 봐요. 이미지의 이름이나, 이미지의 /srv와 같은 모양으로 묶은 폴더를 줘요.
#
#   node/test/smoke.sh nod
#   node/test/smoke.sh .build/hosted
set -euo pipefail

# `mise run dev`가 쓰는 포트를 피해요.
export PORT=4100 ADMIN_PORT=4101
data=$(mktemp -d)
server=

if [ -d "$1" ]; then
  start=(env PDD_DATA="$data" node "$1/node/hosted.mjs")
else
  start=(docker run --rm --publish "127.0.0.1:$PORT:$PORT" --publish "127.0.0.1:$ADMIN_PORT:$ADMIN_PORT"
    --env PORT --env ADMIN_PORT --env PDD_URL --env PDD_ADMIN_URL
    --env GITHUB_CLIENT_ID --env GITHUB_CLIENT_SECRET --env PDD_OPERATORS "$1")
fi

finish() {
  [ -z "$server" ] || kill "$server" 2>/dev/null || true
  rm -rf "$data"
}
trap finish EXIT

fail() {
  echo "$*" >&2
  exit 1
}

# <이름> <주소> <기다리는 상태 코드>. 앞에 선 프록시처럼 이름을 `Host`에 적어요.
answers() {
  local status
  status=$(curl --silent --output "$data/answer" --write-out '%{http_code}' --header "Host: $1" "http://127.0.0.1:$2")
  [ "$status" = "$3" ] || fail "$1 $2: $3 대신 $status 응답을 받았어요. $(cat "$data/answer")"
}

"${start[@]}" >"$data/told" 2>&1 &
server=$!
for _ in {1..30}; do
  kill -0 "$server" 2>/dev/null || break
  sleep 1
done
if kill -0 "$server" 2>/dev/null || wait "$server"; then fail "환경 변수가 없는데 떴어요. $(cat "$data/told")"; fi
server=
for name in PDD_URL PDD_ADMIN_URL GITHUB_CLIENT_ID GITHUB_CLIENT_SECRET PDD_OPERATORS; do
  grep --quiet "$name" "$data/told" || fail "빠진 ${name}을 알려 주지 않았어요. $(cat "$data/told")"
done

export PDD_URL=https://pdd.example PDD_ADMIN_URL=https://admin.pdd.example
export GITHUB_CLIENT_ID=dummy GITHUB_CLIENT_SECRET=dummy PDD_OPERATORS=1
"${start[@]}" &
server=$!
for port in "$PORT" "$ADMIN_PORT"; do
  curl --silent --fail --output /dev/null --retry 30 --retry-delay 1 --retry-all-errors "http://127.0.0.1:$port/healthz" ||
    fail "30초 안에 $port 포트에서 답하지 않았어요."
done

answers pdd.example "$PORT/api/session" 200
answers other.example "$PORT/api/session" 403
answers admin.pdd.example "$ADMIN_PORT/api/operator" 401
answers other.example "$ADMIN_PORT/api/operator" 403
answers admin.pdd.example "$ADMIN_PORT/" 200
grep --quiet '<title>Nod' "$data/answer" || fail '운영자 화면이 들어 있지 않아요.'

kill "$server"
wait "$server" || fail '끄라고 했는데 제대로 꺼지지 않았어요.'
server=
echo '띄우고 끄는 것까지 모두 맞아요.'
