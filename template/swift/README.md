# __NAME__

## 개발 환경 준비

1. [mise](https://mise.jdx.dev)를 설치해요.
2. 저장소 루트에서 mise 설정을 믿게 하고 도구를 설치해요. `pdd init`으로 이 저장소를 만들었으면 이미 끝난 단계예요.

   ```sh
   mise trust
   mise install
   ```

3. Claude Code를 쓰면 PDD 플러그인을 깔아요. 코드를 어디에 둘지와 기능을 더하는 순서를 Claude가 따르게 해요. 이 단계도 `pdd init`이 해 둬요.

   ```sh
   claude plugin marketplace add moncher-tongtong/pdd#v__PDD_VERSION__ --scope project --sparse .claude-plugin plugins
   claude plugin install pdd-swift@pdd --scope project
   ```

4. 워크스페이스를 만들어 Xcode로 열어요. Xcode 버전이 `Tuist.swift`의 범위를 벗어나면 이 단계가 실패해요.

   ```sh
   mise run start
   ```

# mac {
5. 변경을 마치면 lint, 맵 검사, 빌드, 테스트, 테스트가 돌리지 않은 코드, 안 쓰는 코드 검사를 한 번에 돌려요. 푸시할 때도 git 훅이 같은 검사를 돌려요.
# }
# ios {
5. 변경을 마치면 lint, 맵 검사, 빌드, 테스트, 진짜 앱을 켜 보는 시나리오, 한 번도 돌지 않은 코드, 안 쓰는 코드 검사를 한 번에 돌려요. 푸시할 때도 git 훅이 같은 검사를 돌려요.
# }

   ```sh
   mise run check
   ```

앱을 실행할 때는 서버를 함께 띄워요. 서버의 코드를 고치면 다시 떠요.

```sh
mise run serve
```

# ios {
시나리오는 시뮬레이터에 앱을 깔고, 따로 띄운 빈 서버에 이어 사용자처럼 다뤄 봐요. `QA/Sources`에 있어요.

```sh
mise run qa
```

# }
다른 태스크는 `mise tasks`로 확인해요.

## 맵 보기

맥앱 [Nod](https://github.com/moncher-tongtong/pdd/releases)에서 이 저장소의 폴더를 열어요. Swift 코드나 서버 코드, `product/map.json`을 고치면 맵이 따라 바뀌고, 새로 만든 기능 폴더도 다음 스캔에 잡혀요.

## 처음 들어 있는 것

`Features/Hello`와 `Server/src/features/hello`는 앱과 서버, 테스트, 화면 이미지, 맵의 모양을 보여 주는 예시 기능이에요. 첫 기능을 만들 때 지워요. 지울 때는 `Server/src/app.ts`, `Core/Sources/Flag.swift`, `Core/Sources/Event.swift`, `App/Sources`, `Tests/Sources/Shots.swift`, `Tests/Sources/FirstScreenTests.swift`, `product/map.json`에서도 함께 빼요.

# mac {
`Tests/Sources/HelloTests.swift`도 지워요. `Server/migrations`의 파일은 남겨 둬요.
# }
# ios {
`Tests/Sources/HelloTests.swift`와 `QA/Sources/HelloQA.swift`도 지워요. `Server/migrations`의 파일은 남겨 둬요.
# }

첫 기능이 서버를 쓰지 않으면 `App/Sources/URL+Server.swift`도 지워요.

셀 이벤트가 아직 없으면 `Core/Sources`의 `Event.swift`, `EventLog.swift`, `Log.swift`, `Adapters/ConsoleEventLog.swift`와 `Tests/Sources/RecordedEvents.swift`도 지우고, 이벤트가 처음 생길 때 git 기록에서 되살려요. case가 없는 `Event`는 빌드되지 않아요.
