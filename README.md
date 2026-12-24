# PDD

PDD(Product-Driven Development)로 제품을 만들 때 쓰는 글과 도구예요. 앱 저장소에 복사하지 않고 설치해서 써요.

## 구성

| 자리 | 무엇 | 도는 곳 |
|---|---|---|
| `philosophy.md` | 철학과 결정이에요. 먼저 읽어요 | |
| `node/` | npm 패키지 `@moncher-tongtong/pdd`예요. `pdd` 명령과, 스캐너가 보낸 구조에 제품 정의를 입혀 맵을 계산하고 내놓는 NestJS 서버가 들어 있어요 | Node. 서버가 없으면 로컬 |
| `client/` | 서버가 계산한 맵을 그리는 React 화면이에요. 빌드하면 `node/` 패키지 안에 들어가서 서버가 같이 내보내요 | 브라우저 |
| `app/` | 아이디어를 모으고, PRD를 고치고 결정하고, 만든 것을 보고 합치는 맥앱이에요. 서버가 들어 있어서 앱의 저장소를 열면 스스로 띄워요. iPhone과 iPad에서도 돌고, 그때는 Mac에 뜬 서버에 붙어요. SwiftUI로 만들었고 macOS 26과 iOS 26부터 돌아요 | 쓰는 사람의 Mac, iPhone, iPad |
| `local/scanner/swift/` | Swift 코드, 테스트, xcresult에서 구조를 읽는 `codemap`이에요 | 코드가 있는 개발자 컴퓨터와 CI |
| `template/swift/` | `pdd init`이 앱 저장소에 까는 뼈대예요. `pdd init`이 자기 버전의 태그에서 받아 와요. Tuist 프로젝트, 예시 기능, 구조 검사 테스트, 제품 정의가 들어 있어요 | 앱 저장소 |
| `plugins/swift/` | 앱 저장소의 Claude가 제품군, 제품, 기능을 코드 구조로 지키게 하는 플러그인 `pdd-swift`예요. 마켓플레이스는 `.claude-plugin/marketplace.json`이에요 | 앱 저장소의 Claude Code와 서버가 부르는 Codex |

앱의 제품 정의인 `product/map.json`은 앱 저장소에 둬요.

## 새 앱 시작하기

PDD를 설치하고 빈 폴더에서 `pdd init`을 돌리면 PDD로 만드는 앱의 뼈대가 깔려요. 지금은 Swift 앱만 돼요.

1. [mise](https://mise.jdx.dev)와 Node 24를 설치해요. mise로 Node를 깔려면 `mise use -g node@24`를 돌려요.
2. PDD를 설치해요.

   ```sh
   npm install -g @moncher-tongtong/pdd
   ```

   전역에 깔지 않으려면 3번에서 `pdd init` 대신 `npx @moncher-tongtong/pdd init`을 돌려요.

3. 앱을 둘 빈 폴더에서 뼈대를 깔아요.

   ```sh
   mkdir Shop && cd Shop
   pdd init
   ```

   `--name`을 주지 않으면 폴더 이름이 앱 이름이 되고, `--bundle`을 주지 않으면 번들 ID가 `com.example.<이름>`이 돼요. `--platform`은 지금 `swift`만 받아요.

4. 워크스페이스를 만들어 Xcode로 열고, 맵을 브라우저에 열어요.

   ```sh
   pdd start
   ```

`pdd init`은 PDD 저장소의 같은 버전 태그에서 템플릿을 받아 파일을 적은 뒤 다음을 차례로 돌려요. 하나가 실패하면 멈추고 남은 명령을 알려 줘요. `--no-install`을 붙이면 파일만 적어요.

| 명령 | 하는 일 |
|---|---|
| `git init -b main` | git 저장소가 아닐 때만 돌려요 |
| `mise trust`, `mise install` | 앱의 `mise.toml`에 고정한 Tuist, xcsift, Node, 스캐너를 받아요 |
| `mise exec -- npm install` | 앱의 `package.json`에 고정한 서버와 화면을 받아요 |
| `claude plugin marketplace add`, `claude plugin install` | 같은 버전의 플러그인 `pdd-swift`를 프로젝트 설정에 깔아요 |
| `git add --all`, `git commit` | 아직 커밋이 없을 때만 돌려요. PRD로 앱을 만들 때 이 커밋에서 갈라져 나와요 |

`pdd start`는 앱의 mise 태스크 `start`를 불러요. 워크스페이스를 만들어 Xcode로 열고, 맵 서버를 띄운 뒤 브라우저를 열고, 코드가 바뀔 때마다 맵을 다시 보내요.

앱이 쓰는 도구는 모두 앱 저장소 안에 버전이 고정돼요. 앱 저장소에서 전역에 깐 `pdd`를 불러도, 앱의 `node_modules`에 있는 버전이 대신 돌아요.

| 도구 | 고정하는 곳 |
|---|---|
| `pdd` (`start`, `serve`, `check`) | 앱의 `package.json` |
| 스캐너 `codemap`, Tuist, xcsift, SwiftFormat, SwiftLint, Periphery, Node | 앱의 `mise.toml` |

깔리는 것은 다음과 같아요. 이미 있는 파일은 덮어쓰지 않아요.

| 자리 | 무엇 |
|---|---|
| `Project.swift`, `Tuist/` | 앱, 기능, 공용의 세 층으로 나눈 Tuist 프로젝트예요 |
| `App/`, `Core/`, `Features/Hello/` | 뷰와 모델, 테스트, 원격 플래그의 모양을 보여 주는 예시 기능이에요 |
| `Tests/Sources/` | 뷰와 모델의 짝, 테스트 이름, 주석의 언어를 검사하는 테스트예요 |
| `.swiftformat`, `.swiftlint.yml`, `.periphery.yml` | 코드의 모양, 나쁜 습관, 안 쓰는 코드를 검사하는 설정이에요 |
| `.githooks/pre-push` | 푸시하기 전에 `mise run check`를 돌려요. `mise run generate`나 `pdd start`가 켜요 |
| `CLAUDE.md` | 규칙을 글보다 검사로 만들라는 원칙이에요 |
| `product/map.json` | 예시 기능을 설명하는 제품 정의예요 |
| `mise.toml` | 도구 버전과 `start`, `generate`, `lint`, `format`, `dead`, `test`, `structure`, `map`, `map:live`, `check` 태스크예요 |

## 설치하기

`pdd init`이 만든 앱에는 이미 들어 있어요. 이미 있는 앱 저장소에 넣을 때 써요.

서버와 화면은 npm 패키지 하나로, 스캐너와 맥앱은 GitHub Release에서 받아요. 모두 같은 버전으로 나가요.

### 서버와 화면

```sh
npm install --save-dev @moncher-tongtong/pdd
npx pdd serve
```

### 스캐너

앱 저장소의 `mise.toml`에 적으면 mise가 GitHub Release에서 받아 `codemap`을 쓸 수 있게 해요. 지금은 Apple silicon용만 있어요.

```toml
[tools]
"http:codemap" = { version = "0.0.4", url = "https://github.com/moncher-tongtong/pdd/releases/download/v{{ version }}/codemap-{{ version }}-macos-arm64.tar.gz" }
```

### 맥앱

[GitHub Release](https://github.com/moncher-tongtong/pdd/releases)에서 `PDD-<버전>-macos-arm64.dmg`를 받아 `PDD.app`을 응용 프로그램 폴더로 옮겨요. macOS 26과 Apple silicon이 필요해요. 서버와 Node가 앱에 들어 있어서 따로 깔지 않아요.

아직 Apple의 공증을 받지 않아서 처음 열 때 macOS가 막아요. 시스템 설정의 **개인정보 보호 및 보안** 아래쪽에서 **그래도 열기**를 한 번 눌러요.

iPhone과 iPad용은 아직 내려받을 수 없어서 [직접 빌드해서](#맥앱-1) 깔아요.

## 빌드하기

이 저장소에서 빌드해 쓸 수도 있어요.

```sh
mise install
mise run build
```

서버의 명령은 `node/dist/main.js`에, 화면은 `node/dist/client`에, 스캐너는 `.build/codemap/release/codemap`에 생겨요.

아래에서는 `pdd`와 `codemap`으로 적어요.

## 기능 맵 보기

1. 서버를 띄워요.

   ```sh
   pdd serve
   ```

2. 앱 저장소에서 스캐너를 돌려 구조와 제품 정의를 보내요.

   ```sh
   codemap --sources App/Sources --tests Tests/Sources \
     --definition product/map.json --send http://127.0.0.1:3000 --watch
   ```

   `--watch`를 붙이면 스캐너가 끝나지 않고 코드나 제품 정의가 바뀔 때마다 다시 보내요. 테스트 결과도 보내려면 `--results`에 xcresult 묶음이나 묶음이 쌓이는 폴더를 적어요.

3. 브라우저에서 `http://127.0.0.1:3000`을 열어요. 스캐너가 다시 보내면 열린 화면이 알아서 새로 고쳐져요.

서버는 마지막으로 받은 것을 메모리에만 들고 있어요. 서버를 다시 띄우면 스캐너도 다시 돌려요.

## 아이디어 모으기

맵 화면의 **아이디어**는 의견을 모아 다듬는 자리예요. 여기서 나눈 말은 누구에게도 결정할 일로 넘어가지 않아요.

1. **아이디어 올리기**: **+** 버튼을 눌러 떠오르는 만큼만 적어요. **기능 맵**에서 제품군이나 제품, 기능을 누르고 올리면 어디에 대한 것인지도 함께 남아요. 올린 사람은 참여자가 돼요. 에이전트가 문제, 제안, 기대로 짧게 정리해요.
2. **의견 더하기**: 의견은 적은 그대로 남고, 컨펌하면 PRD를 쓸 때 전달돼요. 필요 없는 의견은 올린 사람이 **빼기**를 눌러요.
3. **참여하기**: 함께 다듬고 PRD를 확정할 사람이 각자 등록해요. 올린 사람은 처음부터 참여자예요. 올린 사람이나 참여자가 모두 팀에서 나가면 서버를 띄운 사람이 이어받아요.
4. **컨펌하기**: 참여자가 정한 수만큼 모이면 올린 사람이 눌러요. 몇 명이 모여야 하는지는 **설정**의 **컨펌**에서 골라요. 처음에는 1명이에요.

컨펌한 아이디어에는 의견을 더하지 못해요. 그 뒤의 이야기는 PRD에서 해요.

## PRD 쓰기

PRD는 두 가지로 시작해요.

- **아이디어를 컨펌하기**: 같은 이름의 PRD가 생겨요. **아이디어 보기**를 누르면 어떤 의견에서 나왔는지 볼 수 있어요.
- **작업 바로 시작**: 의견을 모을 것 없이 할 일이 정해졌으면 PRD 화면에서 이름과 할 일만 적어요. **기능 맵**에서 제품군이나 제품, 기능을 누르고 시작해도 돼요. 확정하기 전까지 다른 사람도 **참여하기**를 누를 수 있고, 아이디어처럼 참여자가 정한 수만큼 모여 모두 확정해야 만들기 시작해요.

어느 쪽이든 에이전트가 앱을 살펴본 뒤 아직 정하지 않은 것부터 하나씩 물어요. PRD의 **AI와 이야기하기**를 누르면 옆에 대화가 열려요.

에이전트가 답할 때마다 그때까지 정한 것이 PRD에 옮겨 적혀요. **정할 것**이 남아 있으면 이야기를 이어 가고, 다 정하면 **결정할 일**에 올라가요. 역할이 정해야 하는 것은 에이전트가 여기서 묻지 않고 **결정할 일**로 넘겨요.

에이전트가 정리하고 답하려면 다음이 필요해요.

- 서버를 띄운 컴퓨터에 [Claude Code나 Codex](#일을-맡길-에이전트-고르기)가 깔려 있고 로그인해 있어야 해요. 대화는 그 계정의 사용량을 써요.
- 서버를 앱 저장소의 루트에서 띄워야 해요. 에이전트는 그 폴더의 파일을 읽기만 해요.
- 서버를 띄운 컴퓨터의 브라우저에서 열어야 해요. 다른 컴퓨터에서 부르면 서버가 막아요.

아이디어와 대화, PRD는 앱 저장소 밖의 `~/.pdd/<앱 폴더 이름>/pdd.db`에 SQLite로 저장해요. 앱 폴더를 지워도 남아 있어요. PRD는 고칠 때마다 앞의 것을 두고 새로 쌓아요. 다른 Mac으로 옮기거나 백업할 때는 서버를 끄고 이 파일을 복사해요.

앱은 폴더 이름으로 구분해요. 폴더 이름을 바꾸면 `~/.pdd/` 아래의 폴더 이름도 같이 바꿔요. 이름이 같은 앱 폴더가 둘이면 아이디어가 한 파일에 섞여요.

## 올라온 일 결정하기

맵 화면의 **결정할 일**에는 세 가지가 올라와요. 내가 결정할 것의 개수가 메뉴 옆에 보여요.

| 올라오는 일 | 언제 | 누가 결정해요 |
|---|---|---|
| 역할이 정할 물음 | 이야기하다가 비즈니스나 기술처럼 역할이 정해야 하는 것이 나왔을 때 | 설정에서 그 결정을 맡은 역할 |
| PRD 확정 | 물음의 답이 모두 나오고 PRD를 다 정했을 때 | 참여자 모두 |
| 구현 중 물음 | 만들다가 PRD에도 코드에도 답이 없어서 막혔을 때 | 설정에서 그 결정을 맡은 역할. 맡은 역할이 없으면 참여자 모두 |

물음에는 에이전트가 추천하는 답이 적혀 있어요.

- **이대로 정하기**: 추천하는 답을 그대로 두거나 고쳐서 정해요. 답은 PRD에 붙고 에이전트가 규칙과 화면을 그에 맞춰요. 구현 중 물음은 답하면 PRD 확정을 다시 받지 않고 이어서 만들어요. 여러 명이 정하는 물음은 같은 답에 모여야 끝나요.
- **돌려보내기**: 바로 정할 일이 아니면 까닭을 적어요. 그 물음은 대화에서 정하고, 구현 중이었으면 PRD 확정을 다시 받아요.

PRD는 이렇게 결정해요.

- **확정하기**: 이대로 만들어도 된다고 결정해요. 참여자가 모두 확정해야 끝나요.
- **돌려보내기**: 고칠 것을 적으면 에이전트가 PRD를 고쳐 다시 올려요. 고치는 동안에는 결정할 일과 대화창에 고치고 있다고 나와요.
- **즉시 배포**: 승인을 기다리지 않고 배포할지 PRD 아래에서 골라요. 바꾸면 이미 한 확정을 거두고 새로 올라와요. 모두 확정한 뒤에는 바꾸지 못해요. 배포는 아직 저절로 하지 않아요.
- **AI에게 물어보기**: 옆에 대화가 열려요. 묻기만 하면 기다리던 일이 그대로 남고, PRD가 바뀌면 앞의 결정을 거두고 새로 올라와요.

## 확정한 PRD를 앱으로 만들기

참여자가 모두 확정하면 에이전트가 앱 저장소의 사본에서 PRD대로 만들어요. 확인이 모두 끝나면 저절로 `main`에 합쳐서 맵에도 나와요. 만드는 동안 앱 저장소의 `main`과 작업 폴더는 바뀌지 않아요. 어디까지 왔는지는 **PRD**에서 요청의 이름 옆에 나와요.

서버를 띄운 Mac에서 앱의 `mise run check`가 통과해야 해요. 시뮬레이터를 함께 쓰니 한 번에 하나만 만들고 나머지는 차례를 기다려요.

1. **사본 만들기**: `~/.pdd/<앱 폴더 이름>/builds/<요청 id>`에 git 워크트리를 만들고 PRD를 `product/prd/<요청 id>.json`에 적어요. 브랜치는 `request/<요청 id>`예요.
2. **만들기**: 에이전트가 `pdd-swift` 플러그인의 순서대로 코드와 테스트를 써요. 검사에 쓰는 설정이나 PRD를 고치면 서버가 커밋하기 전에 되돌리고 다시 만들게 해요.
3. **검사하기**: 서버가 `mise run check`를 다시 돌리고, 테스트로 확인할 규칙마다 통과한 테스트가 있는지 봐요. 걸리면 까닭을 에이전트에게 돌려줘서 두 번까지 고치게 해요.
4. **합치기**: 앱 저장소의 `main`에 합치고 테스트 결과를 앱 폴더로 옮겨요. 앱 폴더에서 `main`을 보고 있으면 파일도 바뀌어서, 스캐너를 띄워 두었으면 맵에 바로 나와요. 만드는 사이에 `main`이 바뀌었으면 먼저 합쳐 보고 다시 검사해요. 원격 저장소에는 올리지 않아요.

**과정 보기**를 누르면 에이전트가 한 말과 읽고 고친 파일, 돌린 명령, 막힌 까닭이 옆에 차례로 나와요. 고친 파일을 누르면 적은 내용이 펼쳐져요. Codex는 고친 파일의 이름만 알려 줘요. 다 만든 뒤에도 볼 수 있어요.

검사를 통과하면 **변경 보기**에서 바뀐 파일과 줄을 PR처럼 봐요. `main`에 합친 뒤에도 그 요청이 바꾼 것만 나와요.

다음 때는 저절로 합치지 않고 `request/<요청 id>` 브랜치에 두고 기다려요. **main에 합치기**를 누르면 합쳐요.

- 화면으로 확인할 규칙이 있어요. 아직 저절로 확인하지 못하니 브랜치를 띄워서 직접 봐요.
- 앱 폴더에서 커밋하지 않은 변경과 겹쳐요. 그 변경을 커밋하거나 되돌려요.

만들지 못하면 까닭을 적고 멈춰요. 만드는 사이에 PRD가 바뀌었을 때도 멈추고, 바뀐 PRD를 확정하면 이어서 만들어요. **이어서 만들기**를 누르면 그때까지 만든 것과 그사이 바뀐 `main`을 합쳐 이어 가요. 서버를 꺼도 멈추고, 다시 띄워도 저절로 이어 가지 않아요.

이 컴퓨터에서만 다른 시뮬레이터를 쓰려면 앱 저장소의 `mise.local.toml`에 적어요. 사본에도 같은 설정을 써요.

```toml
[env]
SIMULATOR = "iPhone 18 Pro"
```

0.0.4까지의 `pdd init`으로 만든 앱에는 서버가 읽을 `structure` 태스크가 없어요. [템플릿의 `mise.toml.tmpl`](template/swift/mise.toml.tmpl)에서 `structure`와 `map` 태스크를 옮겨 적고 `.gitignore`에 `mise.local.toml`을 더해요.

## 일을 맡길 에이전트 고르기

정리와 대화, PRD 쓰기, 만들기는 고른 에이전트 하나가 맡아요. 처음에는 Claude Code예요. 서버를 띄운 사람이 맥앱의 **설정**에서 프로젝트마다 하나를 골라요.

| 에이전트 | 필요한 것 | 만들 때 |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | `claude`가 깔려 있고 로그인해 있어야 해요 | 앱에 깐 `pdd-swift` 플러그인을 쓰고 `mise run check`까지 스스로 돌려요 |
| [Codex](https://developers.openai.com/codex/cli) | ChatGPT 앱이나 `codex`가 깔려 있고 로그인해 있어야 해요 | 서버에 든 `pdd-swift`의 스킬을 읽어요. 샌드박스에서 `mise`를 돌릴 수 없어서 검사는 서버만 돌려요 |

하고 있던 일은 하던 에이전트가 마쳐요. 이야기하다가 바꾸면 새 에이전트에게 나눈 말을 처음부터 들려줘요.

Codex의 샌드박스는 대화할 때 앱 폴더를 읽기만 하게 하고, 만들 때는 앱의 사본만 고치게 해요. 그 밖에 읽을 수 있는 것은 서버에 든 스킬, 시스템 도구, `/tmp` 아래의 파일이에요.

## 알림 받기

화면 오른쪽 위의 종을 누르고 브라우저가 물으면 허용해요. 시험 알림이 뜨지 않으면 컴퓨터의 알림 설정에서 브라우저를 허용해요.

맥앱에서는 **설정**의 **알림**에서 켜요. 프로젝트의 창이 열려 있는 동안 그 프로젝트의 알림이 떠요.

다음 일이 생기면 알림이 떠요. 누르면 그 일을 하는 자리가 열려요.

- 내가 결정할 일이 올라왔어요.
- 에이전트가 답을 마쳤어요.
- 에이전트가 답이나 PRD 정리를 마치지 못하고 멈췄어요.

맵을 연 탭이 있어야 알림이 떠요. 탭이 오래 가려져 있으면 브라우저가 느리게 돌려서 1분쯤 늦을 수 있어요.

## 누가 결정하는지 정하기

맵 화면의 **설정**에서 사람과 역할을 더하고, **누가 결정하나요**에 어떤 일을 어느 역할 몇 명이 결정하는지 적어요. 비즈니스와 기술은 미리 적혀 있고, 결정을 더하거나 언제 넘길지를 고칠 수 있어요. 에이전트는 여기에 적힌 글을 읽고 넘길지 정해요. 처음에는 서버를 띄운 사람이 혼자 모두 결정해요.

결정할 사람이 모자라게 규칙이나 역할을 바꾸는 것은 서버가 받지 않아요. 사람은 언제든 뺄 수 있고, 그래서 모자라게 된 곳은 설정에 나와요. 바꿀 때마다 누가 바꿨는지와 함께 `pdd.db`에 쌓여요.

## 로그인하기

처음에는 로그인하지 않아도 돼요. 계정이 하나도 없으면 서버를 띄운 컴퓨터에서 연 사람을 팀의 주인으로 보고, 다른 컴퓨터에서 온 요청은 받지 않아요. 주인이 첫 계정을 만들면 그때부터는 모두 로그인해야 해요.

- 다른 사람은 주인이 만든 초대 코드로 계정을 만들어요. 코드는 7일 동안 쓸 수 있고, 다시 만들면 앞의 것은 쓸 수 없어요.
- 팀과 역할, 결정 표는 주인만 바꿔요.
- 비밀번호를 잊은 사람도 초대 코드를 새로 받아 다시 정해요. 주인이 잊었으면 서버를 띄운 컴퓨터의 앱 저장소에서 `pdd invite`를 돌려 코드를 받아요.
- 비밀번호를 바꾸면 다른 곳의 로그인은 모두 풀려요.

스캐너는 로그인하지 않아요. 대신 서버를 띄운 컴퓨터에서 보낸 것만 받아요.

## 다른 기기에서 열기

맥앱이 띄운 서버는 그 Mac에서만 열려요. 같은 네트워크의 iPhone과 iPad, 다른 Mac에서도 쓰려면 프로젝트마다 켜요.

연결은 암호화하지 않아요. 같은 네트워크의 다른 사람이 비밀번호와 주고받는 글을 엿볼 수 있으니 믿는 네트워크에서만 켜요.

1. [첫 계정](#로그인하기)을 만들어요.
2. 맥앱의 **설정**에서 **다른 기기**를 고르고 **같은 네트워크의 기기에서 열기**를 켜요. 서버를 다시 띄워야 해서, AI가 하던 일이 있으면 멈춰도 되는지 먼저 물어요.
3. 다른 기기의 앱을 열고 **가까이 있는 프로젝트**에서 골라 로그인해요. 목록에 없으면 **서버에 연결**에 설정에 나온 주소를 적어요.

붙지 못하면 다음을 확인해요.

- 두 기기의 시스템 설정에서 **개인정보 보호 및 보안**의 **로컬 네트워크**에 PDD가 켜져 있어야 해요.
- Mac의 방화벽이 들어오는 연결을 모두 막고 있으면 붙을 수 없어요.
- Mac이 잠들면 다른 기기에서도 쓸 수 없어요. 깨우면 앱이 스스로 다시 이어요.

터미널에서 띄우는 서버는 `pdd serve --host 0.0.0.0`으로 열어요. IP 주소와 `.local` 이름으로만 열리니, 도메인을 붙였으면 `--name pdd.example.com`도 적어요.

## 코드와 맵이 맞는지 검사하기

```sh
codemap --sources App/Sources --tests Tests/Sources | pdd check product/map.json
```

맞지 않는 곳이 있으면 목록을 적고 1로 끝나요. 서버를 띄우지 않아도 돼요.

## 다른 플랫폼의 스캐너 만들기

서버는 코드를 읽지 않아서 그대로 써요. 스캐너만 `local/scanner/<플랫폼>/`에 새로 만들어요. 스캐너는 `node/src/features/code-structure/entities/code-structure.entity.ts`의 `CodeStructure` 모양으로 JSON을 내놓으면 돼요. 서버는 받을 때 이 모양을 검사하고 틀리면 받지 않아요.

## 고치기

```sh
mise run check
```

PR을 열거나 main에 푸시하면 GitHub Actions가 Linux 러너에서 같은 `mise run check`를, macOS 러너에서 맥앱의 테스트와 iPhone, iPad용 빌드를 돌려요.

에이전트가 따를 지침은 `CLAUDE.md`와 `.claude/rules/`에 있어요. `.claude/hooks/`의 훅은 에이전트가 TypeScript 파일을 고칠 때마다 린트 위반과 새로 늘어난 주석을 알려 줘요.

### 템플릿

`template/<플랫폼>/`의 파일이 그대로 앱 저장소에 깔려요. 이름과 내용의 빈칸만 바뀌어요.

| 템플릿에 적는 것 | 앱 저장소에 깔리는 것 |
|---|---|
| 이름이 `dot-`으로 시작하는 파일과 폴더 | `.`으로 시작해요 |
| 이름이 `.tmpl`로 끝나는 파일 | `.tmpl`을 떼요 |
| `__NAME__` | 앱 이름 |
| `__BUNDLE__` | 번들 ID의 앞부분 |
| `__PDD_VERSION__` | `pdd init`을 돌린 서버 패키지의 버전. 앱은 같은 버전의 `@moncher-tongtong/pdd`, 스캐너, 플러그인을 받아요 |

`dot-`과 `.tmpl`은 이 저장소에서 git, npm, mise가 템플릿을 설정으로 읽지 않게 하려고 써요.

앱의 `.swiftlint.yml`에 커스텀 규칙을 더하면 `template/tests/test_swiftlint_rules.py`에 잡을 줄과 두어야 할 줄을 함께 적어요. 하나라도 빠지면 테스트가 실패해요.

템플릿을 고치면 빈 폴더에서 `pdd init --template <이 저장소>/template/swift`로 깔아서 `mise run check`가 통과하는지 직접 봐요. 이 검사는 Xcode와 시뮬레이터가 필요해서 `mise run check`에 들어 있지 않아요.

### 플러그인

이 저장소의 하네스와 앱 저장소의 하네스는 자리가 달라요.

| 하네스 | 자리 | 담는 것 |
|---|---|---|
| 이 저장소에서 PDD를 만들 때 | `CLAUDE.md`, `.claude/` | 린트, 포매터, 테스트, mise 규칙과 편집 훅 |
| PDD로 앱을 만들 때 | `plugins/swift/` | 기능을 더하고 코드를 고치는 순서, PDD가 코드를 읽는 데 기대는 구조, Swift와 SwiftUI와 테스트를 쓰는 법, 편집 훅 |

플러그인은 경로로 거는 규칙과 `CLAUDE.md`를 싣지 못해서 지침을 스킬로 둬요. 스킬은 네 층이고, Claude는 지금 하는 일에 필요한 층까지만 읽어요.

| 층 | 자리 | 담는 것 | 읽히는 때 |
|---|---|---|---|
| 진입 | `hooks/session-start.md` | 어느 작업 흐름으로 시작할지 | 세션이 열릴 때 |
| 작업 흐름 | `add-feature`, `change-code`, `connect-remote` | 하는 순서와 단계마다 부를 지식 스킬 | 그 일을 시작할 때 |
| 지식 | `product-map`, `structure`, `swift`, `swiftui`, `testing`, `slop` | 주제 하나의 규칙 | 작업 흐름의 그 단계에 왔을 때 |
| 참고 | 스킬의 `references/` | 일부 작업에만 필요한 방법과 예제 | 스킬이 적어 둔 상황일 때 |

참조는 위에서 아래로만 가고 같은 규칙은 한 곳에만 적어요. 스킬을 새로 만들면 `plugins/tests/test_skill_layers.py`의 층 목록에 올려요. 이 테스트가 층을 거스르는 참조, 끊긴 링크, 가리켜지지 않는 파일, 너무 긴 스킬을 잡아요.

글로 부탁하지 않아도 되는 것은 훅이 해요.

| 훅 | 때 | 하는 일 |
|---|---|---|
| `block_direct_xcode.py` | 셸 명령을 돌리기 전 | `xcodebuild`와 `xcrun simctl`을 직접 부르면 막고 쓸 mise 태스크를 알려요 |
| `flag_added_comments.py` | Swift 파일을 고친 직후 | 이번 편집으로 늘어난 주석 줄을 Claude에게 알려요. 문서 주석, `MARK`, 도구 지시는 빼요 |
| `lint_edited_swift.py` | Swift 파일을 고친 직후 | 이번 편집이 바꾼 줄의 SwiftLint 위반을 Claude에게 알려요. 앱에 SwiftLint나 설정이 없으면 아무것도 하지 않아요 |
| `check-map.sh` | 응답을 마칠 때 | `mise run map`을 돌려 코드와 맵이 어긋나면 Claude에게 돌려줘요. 되먹인 뒤에도 어긋나면 막지 않고 사용자에게 알려요 |

플러그인을 고치면 `claude plugin validate .`로 확인하고, 빈 폴더에서 `claude plugin marketplace add <이 저장소 경로> --scope project`와 `claude plugin install pdd-swift@pdd --scope project`로 깔아 봐요.

### 서버

서버는 맵 서버 하나예요. 루트 모듈 아래에 기능은 `features`에 마이크로 피처로 나눠 두고, 바깥을 잇는 구현은 `infrastructure`에 둬요. `test/layers.spec.ts`가 이 모양과 피처 사이의 의존을 검사해요.

```
node/src/
├── main.ts                            pdd 명령의 진입점
├── cli/                               명령마다 파일 하나. 인자를 읽고 끝날 코드를 돌려줘요. init과 start는 서버 없이 돌아요
├── app.module.ts                      앱 저장소 하나를 맡는 루트 모듈
├── place.ts                           맡은 앱 저장소의 폴더와 데이터를 두는 폴더
├── commands/                          serve, check, invite, openapi가 루트 모듈의 서비스를 불러서 하는 일
├── features/                          마이크로 피처. 피처마다 <이름>.module.ts, .controller.ts, .service.ts
│   ├── product-definition/            PUT /api/definition  사람이 적은 제품 정의를 받아 둬요
│   ├── code-structure/                PUT /api/structure   스캐너가 보낸 구조를 검사해 받아 둬요
│   ├── product-map/                   GET /api/map, /api/events  둘을 합쳐 맵을 계산해요
│   │   └── product-map-<역할>.ts        NestJS를 모르는 계산 (merge, validate, abstract, view)
│   ├── remote-flag/                   GET /api/flags       코드의 플래그를 FlagSource 포트로 원격에 물어요
│   ├── idea/                          /api/ideas  아이디어를 IdeaWriter 포트로 정리해 의견을 모으고, 올린 사람이 컨펌한 것만 요청으로 넘겨요
│   ├── feature-request/               /api/requests       컨펌한 아이디어와 바로 시작한 작업을 PRD를 쓸 요청으로 쌓아 둬요
│   ├── request-intake/                /api/requests/direct  아이디어 없이 작업을 바로 시작하고, 시작한 것을 지워요
│   ├── request-chat/                  /api/requests/:id/chat  요청을 ChatAgent 포트로 에이전트와 이야기하며 구체화해요
│   ├── request-prd/                   /api/requests/:id/prd  대화에서 정한 것을 PrdWriter 포트로 옮겨 적고, 규격에 맞는지와 더 정할 것을 봐요
│   ├── team/                          /api/team  사람과 역할, 누가 무엇을 결정하는지를 정해 두고, 누구인지 아는 사람만 들여보내요
│   ├── agent/                         /api/agent  일을 맡길 에이전트를 고르고, 지금 쓸 수 있는지 봐요
│   ├── account/                       /api/session, /api/account  로그인한 사람을 알아보고, 초대받은 사람의 계정을 만들어요
│   ├── task/                          /api/tasks  사람이 결정해야 하는 일을 올리고, 결정할 수 있는 사람의 결정만 받아요
│   ├── request-status/                /api/requests/statuses  흩어진 상태를 모아 요청이 어디까지 왔고 무엇을 할 수 있는지 정해요
│   ├── live/                          GET /api/live       무엇이 바뀌었는지 열린 화면에 바로 알려요
│   ├── notice/                        GET /api/notices  에이전트가 멈추고 사람을 기다리는 일 가운데 알릴 것을 정해요
│   ├── request-build/                 /api/requests/:id/build  확정한 PRD를 AppWorkspace와 BuildAgent 포트로 만들고, 규칙마다 통과한 테스트가 있는지 봐요
│   ├── request-deploy/                /api/requests/:id/deploy  만든 것을 어떻게 배포할지 PRD를 확정하기 전에 골라요
│   └── event-metric/                  GET /api/metrics     코드의 이벤트를 MetricSource 포트로 원격에 물어요
├── infrastructure/
│   ├── memory/                        저장소 포트를 메모리로 구현해요
│   ├── sqlite/                        서버를 다시 띄워도 남아야 하는 것을 SQLite 파일에 둬요
│   ├── agent/                         에이전트마다 하나씩 모아 Agents 포트로 내놓고, 함께 쓰는 지시문을 둬요
│   ├── claude/                        IdeaWriter, ChatAgent, PrdWriter, BuildAgent를 이 컴퓨터의 Claude Code로 구현해요
│   ├── codex/                         같은 네 가지를 이 컴퓨터의 Codex로 구현해요
│   ├── process/                       명령이 한 줄씩 내놓는 JSON을 읽고, 프로세스가 띄운 자식까지 함께 끝내요
│   ├── workspace/                     AppWorkspace를 앱 저장소의 git 워크트리와 mise로 구현해요
│   └── remote/                        FlagSource, MetricSource의 구현을 앱 저장소의 환경 변수를 보고 골라요
│       ├── firebase/                  Remote Config와 GA4로 구현해요 (FIREBASE_PROJECT_ID, GA4_PROPERTY_ID)
│       └── http/                      직접 띄운 다리 서버로 구현해요 (PDD_FLAGS_URL, PDD_METRICS_URL)
└── utils/                             기능을 모르는 공용 도구
```

피처 안의 폴더는 넷이에요.

| 폴더 | 담는 것 |
|---|---|
| `entities/` | 피처가 다루는 도메인 타입 (`<이름>.entity.ts`) |
| `dto/` | 요청과 응답을 OpenAPI로 적는 클래스. `entities`와 `interfaces`의 타입을 implements 해요 |
| `interfaces/` | 응답의 모양(`-response.interface.ts`)과 바깥에 맡기는 포트(추상 클래스) |
| `constants/` | 값의 목록과 모양 검사에 쓰는 spec |

| 엔드포인트 | 하는 일 |
|---|---|
| `PUT /api/definition` | 사람이 적은 제품 정의를 받아요 |
| `PUT /api/structure` | 스캐너가 읽은 코드 구조를 검사해 받아요 |
| `GET /api/map` | 마지막으로 받은 것으로 계산한 맵과 문제 목록을 내놓아요 |
| `GET /api/events` | 새로 받을 때마다 열린 화면에 알려요 |
| `GET /api/live` | 바뀐 것의 주제를 바로 알려요. 화면은 그 주제에 걸린 것만 다시 받아요 |
| `GET /api/flags` | 코드에 있는 플래그의 원격 값을 읽어 내놓아요 |
| `GET /api/metrics` | 코드에 있는 이벤트의 지표를 읽어 내놓아요 |
| `GET /api/ideas`, `POST /api/ideas` | 아이디어를 내놓고 새로 받아요. `/opinions`, `/participants/me`로 의견과 참여를 바꿔요 |
| `DELETE`, `PUT /api/ideas/:id/opinions/:opinion` | 의견을 PRD로 넘기지 않게 빼거나 다시 넣어요 |
| `POST /api/ideas/:id/summary` | 아이디어를 다시 정리해요 |
| `POST /api/ideas/:id/confirmation` | 컨펌하고 같은 id의 요청을 열어요 |
| `GET /api/requests` | PRD를 쓰는 요청을 내놓아요 |
| `GET`, `POST /api/requests/direct` | 바로 시작한 작업을 내놓고, 아이디어 없이 새로 시작해요. `/:id/participants/me`로 참여를 바꿔요 |
| `GET /api/requests/statuses`, `GET /api/requests/:id/status` | 요청이 어디까지 왔는지와 지금 할 수 있는 일을 내놓아요 |
| `DELETE /api/requests/:id` | PRD와 대화, 만들던 것을 지워요. 아이디어에서 나왔으면 컨펌하기 전으로 돌아가요 |
| `GET /api/requests/:id/chat` | 요청을 두고 나눈 대화를 내놓아요. 쓰고 있는 답도 쓴 만큼 들어 있어요 |
| `POST /api/requests/:id/chat/messages` | 할 말을 보내고 답을 받기 시작해요 |
| `POST /api/requests/:id/chat/reply` | 이야기를 시작하거나 마치지 못한 답을 다시 받아요 |
| `GET /api/requests/:id/prd` | 대화에서 정한 것을 적은 PRD와 더 정할 것을 내놓아요 |
| `POST /api/requests/:id/prd` | 지금까지의 대화를 PRD로 다시 옮겨 적어요 |
| `GET /api/requests/:id/build` | 확정한 PRD를 어디까지 만들었는지 내놓아요 |
| `GET /api/requests/:id/build/steps` | 만들면서 한 일을 차례로 내놓아요 |
| `GET /api/requests/:id/build/changes` | 만들면서 바뀐 파일과 줄을 내놓아요 |
| `POST /api/requests/:id/build` | 만들기 시작하거나 멈춘 것을 이어서 만들어요 |
| `POST /api/requests/:id/build/merge` | 저절로 합치지 않은 것을 사람이 보고 `main`에 합쳐요 |
| `GET`, `PUT /api/requests/:id/deploy` | 승인을 기다리지 않고 배포할지 보고 골라요 |
| `GET`, `POST`, `DELETE /api/session` | 로그인했는지와 누구인지 내놓고, 로그인하고, 로그아웃해요 |
| `POST /api/account`, `PUT /api/account/password` | 첫 계정이나 초대받은 계정을 만들고, 비밀번호를 바꿔요 |
| `POST /api/team/members/:id/invite` | 팀에 더한 사람이 계정을 만들 초대 코드를 만들어요 |
| `GET /api/team/accounts` | 팀의 누가 계정을 만들었고 누구를 초대해 뒀는지 내놓아요 |
| `GET /api/team` | 사람과 역할, 결정 표를 내놓아요. `/roles`, `/members`, `/policies`, `/idea-quorum`으로 바꿔요 |
| `GET`, `PUT /api/agent` | 고른 에이전트와 고를 수 있는 에이전트를 내놓고, 다른 에이전트로 바꿔요 |
| `GET /api/tasks` | 기다리는 결정과 끝난 결정을 내놓아요 |
| `POST /api/tasks/:id/votes` | 받아들이거나 고칠 것을 적어 돌려보내요 |
| `GET /api/notices` | 지금 나를 기다리는 일을 내놓아요. 화면이 새로 생긴 것만 알림으로 띄워요 |

- 컨트롤러는 HTTP로 받아 서비스에 넘기고 돌려받은 것을 내놓기만 해요.
- 서비스는 바깥에 맡길 일을 `interfaces`의 포트로 불러요. 어느 구현을 끼울지는 `infrastructure`의 모듈이 정해요.
- 피처는 다른 피처의 모듈을 가져와 그 서비스를 주입받아 써요. `product-map`은 `product-definition`과 `code-structure`의 서비스로 맵을 계산해요.
- 기능은 어느 원격을 읽는지 몰라요. Firebase 응답을 플래그 값과 지표로 바꾸는 일은 `infrastructure/remote/firebase`가 맡고, 어느 것을 읽을지는 `chosen-remote.source.ts`가 앱 저장소의 mise 설정에서 환경 변수를 볼 때마다 정해요. Firebase가 아닌 원격은 같은 꼴로 답하는 다리 서버를 직접 띄워 `PDD_FLAGS_URL`, `PDD_METRICS_URL`로 읽어요. 다리 서버가 답할 꼴은 `plugins/swift/skills/connect-remote/references/map-custom.md`에 있어요.
- 내놓는 모양은 `interfaces`의 `-response`에 적고, `dto`의 클래스가 그것을 OpenAPI로 옮겨요. 화면의 API 코드가 여기서 나와요.
- `commands`는 `pdd`의 명령이에요. 컨트롤러가 HTTP의 입구라면 명령은 터미널의 입구예요. `check`도 서버와 같은 서비스에 넣어 물어서 화면에 나오는 문제와 늘 같아요.
- 단위 테스트는 코드 옆에 `*.spec.ts`로, HTTP로 묻는 테스트는 `test/*.e2e-spec.ts`로 둬요.

### 화면

```sh
mise run dev
```

서버는 3000에, 화면은 5173에 떠요. 화면은 고치면 바로 바뀌고 `/api`는 서버로 넘어가요.

- 서버를 부르는 코드와 맵의 타입은 손으로 쓰지 않아요. 서버가 `pdd openapi`로 적은 OpenAPI에서 Orval이 `client/src/shared/api/generated`에 태그별로 만들어요. 서버를 부를 때는 모두 `client/src/shared/api/http.ts`를 지나요. 저장소에 올리지 않으니 서버의 API를 고치면 `npm --prefix client run api`로 다시 만들어요.
- 서버에서 받은 맵은 TanStack Query가 들고 있고, 무엇을 고르고 어느 깊이를 보는지는 여러 위젯이 함께 봐서 Zustand가 들고 있어요. 한 곳에서만 쓰는 상태는 그 컴포넌트에 둬요.
- 컨트롤러의 `operationId`가 화면의 훅 이름이 돼요. `getMap`이면 `useGetMap`이에요. 엔티티가 이것을 `entities/map/api/useMap.ts`처럼 얇게 감싸 내놓아요.
- 채팅은 [assistant-ui](https://www.assistant-ui.com/docs/runtimes/custom/external-store)의 `ExternalStoreRuntime`과 프리미티브로 만들었어요. 대화는 서버가 들고 있고 화면은 받은 대로 넘겨요.
- `client/src`는 FSD를 따라요. 위층은 아래층만 가져오고, 조각은 `index.ts`로 내놓은 것만 가져와요. 어기면 `client/test/layers.spec.ts`가 실패해요.

| 층 | 담는 것 |
|---|---|
| `app` | 시작하는 자리와 전체에 거는 것. 서버에서 맵을 받고, 주소에 맞는 화면을 틀 안에 놓아요 |
| `pages` | 화면 한 장. 기능 목록, 기능 맵, 아이디어, PRD, 결정할 일, 설정이 있어요 |
| `widgets` | 사이드바, 맵 한 장, 고른 것의 정의, 기능의 구성요소, 요청의 PRD와 구현, 옆에 여는 대화 |
| `features` | 로그인하기, 맵에서 고르기, 색 바꾸기, 아이디어 올리기, 아이디어 다듬기, 작업 바로 시작하기, PRD 고치기, AI와 이야기하기, 결정하기, 알림 띄우기, 팀 고치기, 서버의 알림 따라가기 |
| `entities` | 맵과 아이디어, 기능 요청, 대화, PRD, 구현, 팀, 결정할 일, 알릴 일. 맵을 그리는 SVG |
| `shared` | 만든 API 코드, 화면의 말, 어디서나 쓰는 조각 |

### 맥앱

맥앱은 `app/`에 있고 Xcode 27.2가 필요해요. 서버와 화면을 먼저 빌드한 뒤 `app` 폴더에서 돌려요.

```sh
mise run build
cd mac
mise trust && mise install
mise run generate
mise run build
open ../.build/mac/Build/Products/Release/PDD.app
```

- 서버를 부르는 코드는 화면과 마찬가지로 서버의 OpenAPI에서 만들어요. 서버의 API를 바꿨으면 `mise run generate`를 다시 돌려요.
- 앱의 저장소 폴더를 열면 앱에 든 서버가 그 폴더에서 떠요. 로그인 셸에서 띄워서 에이전트와 도구를 터미널에서처럼 찾아요. 창을 닫아도 서버는 돌고, 앱을 끄면 함께 꺼져요.
- 터미널에서 `pdd serve`로 먼저 띄웠으면 그 서버에 붙어요. 다른 컴퓨터에 띄운 서버에는 주소로 붙어요.
- 테스트는 `mise run test`로 돌려요.
- `mise run dmg`는 앱을 빌드해서 `.build/dmg`에 dmg로 묶어요.
- iPhone과 iPad에 깔려면 `app/PDD.xcworkspace`를 Xcode로 열어요. PDD 타깃의 **Signing & Capabilities**에서 팀을 고르고 기기를 골라 실행해요. 프로젝트를 다시 만들면 팀도 다시 골라요.
- iPhone과 iPad용으로 빌드되는지는 `mise run ios`로 봐요.

## 내보내기

1. `node/package.json`의 `version`을 올려 `main`에 넣어요.
2. 그 커밋에 같은 버전의 태그를 달아 올려요.

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

태그가 올라오면 `.github/workflows/release.yml`이 npm 패키지, 스캐너, 맥앱을 만들고, 모두 되면 서버와 화면을 npm에, 스캐너와 맥앱을 GitHub Release에 올려요. 태그와 `version`이 다르면 올리지 않아요.
