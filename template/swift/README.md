# __NAME__

## 개발 환경 준비

1. [mise](https://mise.jdx.dev)를 설치해요.
2. 저장소 루트에서 mise 설정을 믿게 하고 도구를 설치해요. `pdd-init`으로 이 저장소를 만들었으면 이미 끝난 단계예요.

   ```sh
   mise trust
   mise install
   npm install
   ```

3. Claude Code를 쓰면 PDD 플러그인을 깔아요. 코드를 어디에 둘지와 기능을 더하는 순서를 Claude가 따르게 해요. 이 단계도 `pdd-init`이 해 둬요.

   ```sh
   claude plugin marketplace add moncher-tongtong/pdd#v__PDD_VERSION__ --scope project --sparse .claude-plugin plugins
   claude plugin install pdd-swift@pdd --scope project
   ```

4. Xcode 워크스페이스를 만들고 맵을 열어요. Xcode 버전이 `Tuist.swift`의 범위를 벗어나면 이 단계가 실패해요.

   ```sh
   mise start
   ```

5. 변경을 마치면 lint, 빌드, 테스트, 맵 검사를 한 번에 돌려요.

   ```sh
   mise run check
   ```

다른 태스크는 `mise tasks`로 확인해요.

## 맵 보기

`mise start`는 워크스페이스를 만든 뒤 맵 서버를 `http://127.0.0.1:8765`에 띄우고 브라우저에 열어요. 워크스페이스가 이미 있으면 `mise run map:live`로 맵만 열어요. Swift 코드나 `product/map.json`을 고치면 열린 화면이 알아서 새로 고쳐져요.

## 처음 들어 있는 것

`Features/Hello`는 모듈, 뷰와 모델, 테스트, 맵의 모양을 보여 주는 예시 기능이에요. 첫 기능을 만들면 지워요. 지울 때는 `Project.swift`, `Core/Sources/Flag.swift`, `Core/Sources/Event.swift`, `App/Sources`, `product/map.json`에서도 함께 빼요.
