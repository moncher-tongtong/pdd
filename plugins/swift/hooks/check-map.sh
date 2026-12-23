#!/bin/sh
# Stop 훅이에요. 응답을 마치기 전에 코드와 product/map.json이 맞는지 보고, 어긋나면 exit 2로 되먹여요.
# 되먹임을 받고 이어 간 응답(stop_hook_active)에서는 다시 막지 않고 사용자에게 알려요. 사용자에게 물어야 고칠 수 있는 경우가 있어요.
input=$(cat)
cd "$CLAUDE_PROJECT_DIR" || exit 0
[ -f product/map.json ] || exit 0
command -v mise >/dev/null || exit 0
out=$(mise run map 2>&1) && exit 0
if echo "$input" | grep -Eq '"stop_hook_active" *: *true'; then
  echo '{"systemMessage": "코드와 product/map.json이 아직 맞지 않아요. mise run map으로 확인해요."}'
  exit 0
fi
{
  echo "코드와 product/map.json이 맞지 않아요. 고친 뒤에 마쳐요. 만든 화면, 버튼, 처리의 설명은 코드에 맞게 적어요. 기능, 가설, 규칙은 지어내지 말고 사용자에게 물어요."
  echo "$out" | tail -n 30
} >&2
exit 2
