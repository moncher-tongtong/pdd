---
paths:
  - "**/*.spec.ts"
  - "**/*.spec.tsx"
  - "**/test/**"
  - "scanner/**/Tests/**"
---

# 테스트

## 이름과 모양

테스트 이름은 지켜져야 하는 동작을 말하는 한국어 문장으로 지어요.

- 서버, 화면, pdd-init은 Vitest로 쓰고 `it('…')`에 문장을 적어요.
- 스캐너는 Swift Testing으로 써요. `@Test`는 함수 윗줄에 따로 두고 함수 이름을 백틱으로 감싸요.

## 무엇을 어디서 테스트할지

| 대상 | 자리 |
|---|---|
| 서버의 계산과 서비스 | 그 파일 옆의 `*.spec.ts` |
| 서버의 HTTP 응답 | `server/test/*.e2e-spec.ts` |
| 서버 폴더가 지킬 모양 | `server/test/layers.spec.ts` |
| 화면 | `web/test` |
| 뼈대 깔기 | `pdd-init/src`의 파일 옆 `*.spec.ts` |
| 스캐너 | `scanner/swift/codemap/Tests/codemapTests` |
| 편집 훅 | `.claude/hooks/test_*.py` |
