/** 앱 저장소에 둘 워크플로의 자리예요. */
export const WORKFLOW_PATH = '.github/workflows/nod-map.yml';

/** `main`이 바뀔 때마다 앱을 검사하고 `project`의 맵을 `server`로 보내는 워크플로예요. 검사에 실패해도 어느 규칙이 깨졌는지 보이게 보내요. */
export const workflowFor = (
  server: string,
  project: string,
): string => `# main이 바뀔 때마다 앱을 검사하고 Nod의 기능 맵을 업데이트해요.
name: nod-map

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: nod-map-\${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read
  id-token: write

jobs:
  map:
    # 셀프 호스티드 러너를 쓰려면 그 러너의 라벨로 바꿔요.
    runs-on: xcode-27
    steps:
      - uses: actions/checkout@v4

      - uses: jdx/mise-action@v2

      - name: 앱을 검사해요
        run: mise run check

      - name: 기능 맵을 보내요
        if: \${{ !cancelled() }}
        run: |
          set -euo pipefail
          mise run --quiet structure > "$RUNNER_TEMP/structure.json"
          jq -n --slurpfile definition product/map.json --slurpfile structure "$RUNNER_TEMP/structure.json" \\
            '{definition: $definition[0], structure: $structure[0]}' > "$RUNNER_TEMP/map.json"
          token=$(curl -fsS -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \\
            "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=${server}" | jq -r .value)
          curl -sS --fail-with-body -X PUT -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \\
            --data-binary "@$RUNNER_TEMP/map.json" "${server}/ci/projects/${project}/map"
`;
