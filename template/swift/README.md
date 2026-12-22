# __NAME__

## 개발 환경 준비

1. [mise](https://mise.jdx.dev)를 설치해요.
2. 저장소 루트에서 mise 설정을 믿게 하고 도구를 설치해요. `pdd init`으로 이 저장소를 만들었으면 이미 끝난 단계예요.

   ```sh
   mise trust
   mise install
   npm install
   ```

3. Claude Code를 쓰면 PDD 플러그인을 깔아요. 코드를 어디에 둘지와 기능을 더하는 순서를 Claude가 따르게 해요. 이 단계도 `pdd init`이 해 둬요.

   ```sh
   claude plugin marketplace add moncher-tongtong/pdd#v__PDD_VERSION__ --scope project --sparse .claude-plugin plugins
   claude plugin install pdd-swift@pdd --scope project
   ```

4. 워크스페이스를 만들어 Xcode로 열고, 맵을 브라우저에 열어요. Xcode 버전이 `Tuist.swift`의 범위를 벗어나면 이 단계가 실패해요.

   ```sh
   npx pdd start
   ```

   PDD를 전역에 깔았으면 `pdd start`만 쳐도 돼요. 어느 쪽이든 이 저장소의 `node_modules`에 있는 버전이 돌아요.

5. 변경을 마치면 lint, 빌드, 테스트, 맵 검사를 한 번에 돌려요.

   ```sh
   mise run check
   ```

다른 태스크는 `mise tasks`로 확인해요.

## 맵 보기

`pdd start`는 워크스페이스를 만들어 Xcode로 연 뒤 맵 서버를 `http://127.0.0.1:8765`에 띄우고 브라우저에 열어요. 워크스페이스가 이미 있으면 `mise run map:live`로 맵만 열어요. Swift 코드나 `product/map.json`을 고치면 열린 화면이 알아서 새로 고쳐져요. 맵을 띄워 둔 동안 새로 만든 기능 폴더도 다음 스캔에 잡혀요.

## 배포 준비

맵 화면의 **요청**에서 승인한 기능은 `mise run deploy`로 App Store 심사에 제출돼요. 심사를 통과해도 바로 출시되지는 않고 App Store Connect에서 직접 출시해요. 처음 한 번 다음을 준비해요.

1. App Store Connect에 이 앱의 번들 ID로 앱을 만들고, 스크린샷, 설명, 개인정보, 연령 등급처럼 심사에 필요한 정보를 채워요.
2. `Project.swift`의 `DEVELOPMENT_TEAM`에 팀 ID를 적어요.
3. 앱 아이콘을 넣어요.
4. 앱이 쓰는 암호화를 확인하고 `Project.swift`의 `infoPlist`에 `ITSAppUsesNonExemptEncryption`을 적어요.
5. App Store Connect에서 App Manager 권한의 API 키를 만들어 저장소 밖에 두고, 커밋하지 않는 `mise.local.toml`에 적어요.

   ```toml
   [env]
   ASC_KEY_ID = "<키 ID>"
   ASC_ISSUER_ID = "<발급자 ID>"
   ASC_KEY_PATH = "<AuthKey_….p8의 절대 경로>"
   ```

버전은 `1.<커밋 수>`로, 빌드 번호는 올린 시각으로 매겨요. 다른 방식을 쓰려면 `fastlane/Fastfile`을 고쳐요.

## 처음 들어 있는 것

`Features/Hello`는 모듈, 뷰와 모델, 테스트, 맵의 모양을 보여 주는 예시 기능이에요. 첫 기능을 만들면 지워요. 지울 때는 `UITests/Sources/HelloUITests.swift`를 지우고 `Project.swift`, `Core/Sources/Flag.swift`, `Core/Sources/Event.swift`, `App/Sources`, `product/map.json`에서도 함께 빼요.
