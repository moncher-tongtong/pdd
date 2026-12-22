---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/.oxlintrc.json"
  - "**/.prettierrc"
  - ".claude/hooks/**"
  - ".claude/settings.json"
  - ".github/workflows/**"
---

# 포매터와 린터

## 위반은 네 군데에서 걸려요

| 시점 | 장치 | 하는 일 |
|---|---|---|
| TypeScript 파일을 고친 직후 | `.claude/hooks/lint_edited_typescript.py` | 이번 편집이 쓴 줄의 oxlint 위반을 에이전트에게 돌려줘요. 편집을 되돌리지는 않아요. 그 패키지에 `npm ci`를 하지 않았으면 아무것도 하지 않아요 |
| TypeScript 파일을 고친 직후 | `.claude/hooks/flag_added_comments.py` | 이번 편집으로 늘어난 주석 줄을 알려요 |
| 작업을 마칠 때 | `mise run check` | 서버, 화면, pdd-init은 Prettier, oxlint, tsc로, 스캐너는 SwiftFormat으로 검사하고 테스트를 모두 돌려요. 하나라도 실패하면 실패해요 |
| PR과 main 푸시 | `.github/workflows/check.yml` | GitHub Actions의 Linux 러너에서 `mise run check`를 돌려요 |

편집 훅 둘은 `.claude/settings.json`의 `PostToolUse`에 등록돼 있어요.

## 설정에는 프로젝트 고유한 것을 넣지 않아요

린터와 포매터 설정에는 특정 경로와 이름, 이 저장소에서만 통하는 규칙을 넣지 않아요. 프로젝트 규칙을 강제해야 하면 테스트로 만들어요. 서버의 폴더 모양은 `server/test/layers.spec.ts`가 그렇게 검사해요.

## 규칙을 끌 때는 범위를 좁혀요

규칙을 끄는 주석(`// oxlint-disable`, `// prettier-ignore`)은 꼭 필요한 줄에만 써요. `-next-line`처럼 범위를 좁혀요.

## 아직 막지 못한 곳

- 푸시와 머지는 막지 않아요. CI가 실패해도 브랜치 보호를 켜지 않아서 머지할 수 있어요.
- CI는 PR의 마지막 커밋만 검사해서 중간 커밋의 위반은 그대로 올라갈 수 있어요.
- 편집 훅은 편집한 줄의 위반만 알려요. 함수 길이처럼 선언 첫 줄에 걸리는 위반은 그 줄을 편집하지 않았으면 나오지 않아요. 작업을 마칠 때 `mise run check`로 확인해요.
- 안 쓰는 코드는 찾지 않아요.
- 주석과 테스트 이름이 한국어인지는 검사하지 않아요.
