---
paths:
  - "mise.toml"
  - "mise.lock"
---

# mise

- 모든 CLI 도구 버전은 `mise.toml`에 고정하고 `mise.lock`에 체크섬까지 잠가요.
- 새 클론이나 새 워크트리에서는 `mise trust`를 먼저 돌려요. mise는 믿지 않는 경로의 설정을 읽지 않아요. 그다음
  `mise install`과 `mise run build`를 돌려요.
- 도구 추가·변경은 `mise use <tool>@<version>`으로만 하고, `mise.toml`과 `mise.lock`을 함께 커밋해요.
  Homebrew, 전역 설치는 쓰지 않아요.
- 버전은 정확한 값으로 고정해요(`latest`나 `0.64` 같은 범위 표기 금지).
- 새 반복 작업은 스크립트 파일 대신 태스크로 추가해요.
