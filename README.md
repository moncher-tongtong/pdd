# PDD

PDD(Product-Driven Development)로 제품을 만들 때 쓰는 글과 도구예요. 앱 저장소에 복사하지 않고 설치해서 써요.

## 구성

| 자리 | 무엇 | 도는 곳 |
|---|---|---|
| `philosophy.md` | 철학과 결정이에요. 먼저 읽어요 | |
| `node/` | `pdd` 명령, 코드 구조에 제품 정의를 입힌 맵을 계산해 내놓는 NestJS 서버, 서버가 시킨 일을 하는 러너가 들어 있어요 | Node. 러너는 [프로젝트에 이은 Mac](#프로젝트의-일을-하는-mac) |
| `app/` | 아이디어를 모으고, PRD를 고치고 결정하고, 만든 것을 보고 합치는 맥앱 Nod예요. 빌드할 때 정한 서버 하나에 붙어요. Mac에서는 러너도 함께 켜요. iPhone과 iPad에서도 돌아요. SwiftUI로 만들었고 macOS 26과 iOS 26부터 돌아요 | 쓰는 사람의 Mac, iPhone, iPad |
| `admin/` | 운영자가 조직과 사람을 보고 멈추고 지우고, 기능을 끄고 켜는 [화면](#운영자-화면-쓰기)이에요. React로 만들었고 고객에게는 내놓지 않아요 | 운영자의 브라우저 |
| `Dockerfile` | [올려서 운영할 서버](docs/hosting.md)와 운영자 화면을 담는 이미지예요 | 서비스를 운영하는 기계 |
| `local/scanner/swift/` | Swift 코드와 서버의 테스트, xcresult와 vitest의 결과에서 구조를 읽는 `codemap`이에요 | 코드가 있는 개발자 컴퓨터와 CI |
| `template/swift/` | `pdd init`이 앱 저장소에 까는 뼈대예요. `pdd init`이 자기 버전의 태그에서 받아 와요. Swift 앱, TypeScript 서버, 예시 기능, 구조 검사 테스트, 제품 정의가 들어 있어요 | 앱 저장소 |
| `plugins/swift/` | 앱 저장소의 Claude가 제품군, 제품, 기능을 코드 구조로 지키게 하는 플러그인 `pdd-swift`예요. 마켓플레이스는 `.claude-plugin/marketplace.json`이에요 | 앱 저장소의 Claude Code와 러너가 부르는 Codex |

앱의 제품 정의인 `product/map.json`은 앱 저장소에 둬요.

## 새 앱 시작하기

PDD를 설치하고 빈 폴더에서 `pdd init`을 돌리면 PDD로 만드는 앱의 뼈대가 깔려요. Swift 앱과 그 앱이 부르는 TypeScript 서버가 함께 깔려요. Apple silicon이 필요해요.

1. [mise](https://mise.jdx.dev)를 설치해요.
2. mise로 `pdd`와 `pdd`가 쓰는 Node를 설치해요. 버전은 [GitHub Release](https://github.com/moncher-tongtong/pdd/releases)에서 골라요.

   ```sh
   mise use -g node@24 'http:pdd[url=https://github.com/moncher-tongtong/pdd/releases/download/v{{ version }}/pdd-{{ version }}-macos-arm64.tar.gz]@0.0.5'
   ```

3. 앱을 둘 빈 폴더에서 뼈대를 깔아요.

   ```sh
   mkdir Shop && cd Shop
   pdd init
   ```

   `--name`을 주지 않으면 폴더 이름이 앱 이름이 되고, `--bundle`을 주지 않으면 번들 ID가 `com.example.<이름>`이 돼요. `--platform`은 `mac`과 `ios`를 받고, 주지 않으면 `mac`이에요.

4. 워크스페이스를 만들어 Xcode로 열어요.

   ```sh
   mise run start
   ```

5. 앱을 실행하기 전에 다른 터미널에서 앱이 부르는 서버를 띄워요.

   ```sh
   mise run serve
   ```

6. [개발용 서버를 띄우고 맥앱에서 이 앱의 폴더를 열어요](#기능-맵-보기). 기능 맵이 나오고, 코드나 `product/map.json`을 고치면 따라 바뀌어요.

`pdd init`은 PDD 저장소의 같은 버전 태그에서 템플릿을 받아 파일을 적은 뒤 다음을 차례로 돌려요. 하나가 실패하면 멈추고 남은 명령을 알려 줘요. `--no-install`을 붙이면 파일만 적어요.

| 명령 | 하는 일 |
|---|---|
| `git init -b main` | git 저장소가 아닐 때만 돌려요 |
| `mise trust`, `mise install` | 앱의 `mise.toml`에 고정한 PDD, Tuist, xcsift, Node를 받아요 |
| `claude plugin marketplace add`, `claude plugin install` | 같은 버전의 플러그인 `pdd-swift`를 프로젝트 설정에 깔아요 |
| `git add --all`, `git commit` | 아직 커밋이 없을 때만 돌려요. PRD로 앱을 만들 때 이 커밋에서 갈라져 나와요 |

앱이 쓰는 도구는 `pdd`와 스캐너 `codemap`까지 모두 앱의 `mise.toml`에 버전이 고정돼요.

깔리는 것은 다음과 같아요. 이미 있는 파일은 덮어쓰지 않아요.

| 자리 | 무엇 |
|---|---|
| `Project.swift`, `Workspace.swift`, `Tuist/` | 앱, 기능, 공용의 세 층으로 나눈 Tuist 프로젝트예요 |
| `App/`, `Core/`, `Features/Hello/` | 뷰와 모델, 원격 플래그의 모양을 보여 주는 예시 기능이에요 |
| `Server/` | 앱이 부르는 서버예요. Hono와 Postgres로 만들었고 서버의 규격에서 앱의 `Api` 모듈이 만들어져요 |
| `Tests/Sources/` | 화면을 띄워 눌러 보는 예시 테스트예요. 뷰와 모델의 짝, 테스트 이름, 주석의 언어를 검사하고 화면의 이미지를 남기는 테스트도 있어요 |
| `.swiftformat`, `.swiftlint.yml`, `.periphery.yml` | 코드의 모양, 나쁜 습관, 안 쓰는 코드를 검사하는 설정이에요 |
| `.githooks/pre-push` | 푸시하기 전에 `mise run check`를 돌려요. `mise run generate`나 `mise run start`가 켜요 |
| `CLAUDE.md` | 규칙을 글보다 검사로 만들라는 원칙이에요 |
| `product/map.json` | 예시 기능을 설명하는 제품 정의예요 |
| `mise.toml` | 도구 버전과 태스크예요. 목록은 `mise tasks`로 봐요 |

## 설치하기

`pdd init`이 만든 앱에는 이미 들어 있어요. 이미 있는 앱 저장소에 넣을 때 써요.

모두 GitHub Release에서 같은 버전으로 받아요.

### 명령

앱 저장소의 `mise.toml`에 적으면 mise가 받아 `pdd`와 스캐너 `codemap`을 쓸 수 있게 해요. 지금은 Apple silicon용만 있어요.

```toml
[tools]
node = "24.24.0"
"http:pdd" = { version = "0.0.5", url = "https://github.com/moncher-tongtong/pdd/releases/download/v{{ version }}/pdd-{{ version }}-macos-arm64.tar.gz" }
```

| 명령 | 하는 일 |
|---|---|
| `pdd init` | 빈 폴더에 [새 앱의 뼈대](#새-앱-시작하기)를 깔아요 |
| `pdd check` | [코드와 맵이 맞는지](#코드와-맵이-맞는지-검사하기) 봐요 |
| `pdd client` | 앱의 서버가 적은 OpenAPI에서 앱이 부를 Swift 코드를 만들어요 |
| `pdd compatible` | 새 OpenAPI의 서버가 이미 배포한 앱의 요청도 그대로 받는지 봐요 |
| `pdd docs` | 이 컴퓨터의 SDK에서 API의 모양과 쓸 수 있는 버전을 찾아요 |
| `pdd untested` | 앱의 마지막 테스트가 한 번도 돌리지 않은 Swift 코드를 찾아요 |
| `pdd openapi` | PDD 서버가 받고 내놓는 것을 OpenAPI로 적어 내놓아요. 맥앱이 여기서 만든 코드를 써요 |

인자는 `pdd`만 치면 나와요. 서버를 띄우는 명령은 없어요. 서버는 [이 저장소에서 띄워요](#기능-맵-보기).

### 맥앱

[GitHub Release](https://github.com/moncher-tongtong/pdd/releases)에서 `Nod-<버전>-macos-arm64.dmg`를 받아 `Nod.app`을 응용 프로그램 폴더로 옮겨요. macOS 26과 Apple silicon이 필요해요.

아직 Apple의 공증을 받지 않아서 처음 열 때 macOS가 막아요. 시스템 설정의 **개인정보 보호 및 보안** 아래쪽에서 **그래도 열기**를 한 번 눌러요.

내려받은 앱은 빌드할 때 정한 서버에 붙어요. 이 컴퓨터에 띄운 서버를 보려면 앱을 끄고 주소를 줘서 다시 열어요. 주소는 열 때마다 줘요.

```sh
open -a Nod --args -server http://127.0.0.1:3000
```

앱이 열리면 [로그인하고](#로그인하기) 조직을 만든 뒤, **폴더 열기**를 눌러 앱 저장소의 폴더를 골라요. 서버를 띄우는 것 말고는 [기능 맵 보기](#기능-맵-보기)의 순서와 같아요. 폴더를 이으면 이 Mac이 [그 프로젝트의 일을 해요](#프로젝트의-일을-하는-mac).

iPhone과 iPad용은 아직 내려받을 수 없어서 [직접 빌드해서](#맥앱-1) 깔아요.

## 빌드하기

이 저장소에서 빌드해 쓸 수도 있어요.

```sh
mise install
mise run build
```

`pdd`는 `node/dist/main.js`에, 스캐너는 `.build/codemap/release/codemap`에, 운영자 화면은 `admin/dist`에 생겨요.

아래에서는 `pdd`와 `codemap`으로 적어요.

## 기능 맵 보기

1. 이 저장소를 [빌드한](#빌드하기) 뒤에 개발용 서버를 띄워요.

   ```sh
   mise run dev
   ```

   서버가 `http://127.0.0.1:3000`에 떠요. 로그인할 때 쓰는 가짜 GitHub도 3002번 포트에 함께 떠요. 둘 다 이 컴퓨터에서만 열려요.

2. [맥앱](#맥앱)을 이 서버에 붙여 열고 [로그인해요](#로그인하기). 서버가 꺼져 있으면 까닭을 보여 주고, 서버를 띄우면 저절로 이어져요.
3. **조직 만들기**를 눌러 조직을 만들어요. 이름이 같은 워크스페이스가 함께 생겨서 열려요.
4. **폴더 열기**를 눌러 앱 저장소의 폴더를 골라요. 들어간 프로젝트가 있으면 왼쪽 위의 이름을 누르고 **폴더 열기…**를 골라요.
5. 프로젝트의 이름을 정하고, 이 Mac이 할 일과 서버로 보내는 것을 읽은 뒤 **동의하고 잇기**를 눌러요. 프로젝트가 생기고 맵이 나와요.

이미 이은 폴더를 열면 새로 만들지 않고 그 프로젝트를 보여 줘요. 손님은 폴더를 열 수 없어요.

앱마다 프로젝트가 따로 있어서 아이디어와 PRD, 팀이 섞이지 않아요. 한번 만든 프로젝트는 서버를 다시 띄워도 그대로 있어요.

서버의 데이터는 이 저장소의 `.build/dev`에 있어요. 처음부터 다시 하려면 서버를 끄고 이 폴더를 지워요.

코드나 제품 정의가 바뀌면 열린 화면이 알아서 새로 고쳐져요.

### 프로젝트의 일을 하는 Mac

서버에는 앱의 코드가 없어요. 그래서 코드를 읽어 맵을 그리고, 에이전트와 이야기하고, 앱을 만들고 합치는 일은 모두 프로젝트에 이은 Mac이 해요. 맥앱에서 폴더를 이으면 그 Mac이 프로젝트의 Mac이 돼요. iPhone과 iPad에서는 폴더를 이을 수 없어요.

맥앱은 이은 폴더가 있는 동안 러너를 함께 켜 둬요. 러너는 서버에 할 일을 묻고, 앱의 `mise.toml`에 고정한 스캐너를 띄워 읽은 것을 서버로 보내요. 로그인 셸에서 켜서 터미널에서 쓰던 `mise`, `claude`, `codex`를 그대로 찾아요.

- 창을 모두 닫아도 맥앱이 켜져 있으면 일해요.
- 맥앱을 끄거나 로그아웃하면 러너도 꺼져요. AI가 하고 있는 일이 있으면 맥앱을 끄기 전에 물어요. 하던 구현은 맥앱을 다시 켜면 이어서 해요.
- 러너가 켜지자마자 세 번 이어서 꺼지면 더 켜지 않아요. **설정**의 **이 Mac**에서 러너가 남긴 말을 보고, 고친 뒤에 **다시 켜기**를 눌러요.

에이전트는 그 Mac에 로그인해 둔 Claude나 Codex의 계정으로 일하고, 쓴 코드는 샌드박스 없이 돌려서 검사해요. 프로젝트에 들어간 사람은 누구나 일을 시킬 수 있어요. 코드의 구조, 대화, PRD, 에이전트가 파일에 쓴 글, 바뀐 코드, 화면을 찍은 이미지는 서버로 보내요.

이 Mac에 이은 폴더는 **설정**의 **이 Mac**에 나와요. 여기서 **연결 끊기**를 누르면 그 프로젝트의 일을 더 하지 않아요.

프로젝트를 고르는 화면에는 이은 Mac의 이름과 함께 그 Mac이 켜져 있는지 나와요. 앱 폴더가 없어졌거나 스캐너가 멈췄으면 켜져 있어도 그 까닭이 나와요. Mac이 없거나 일하지 못하면 프로젝트의 화면 위에도 나와요.

Mac이 꺼져 있을 때 시킨 일은 종류에 따라 이렇게 돼요.

- 앱을 만들거나 합치는 일은 Mac이 켜질 때까지 기다렸다가 이어서 해요.
- 에이전트의 답이나 정리처럼 사람이 기다리는 일은 Mac을 켜 달라고 바로 알려요.

프로젝트마다 Mac은 하나이고, 프로젝트의 관리자가 자기 Mac만 이을 수 있어요. 다른 Mac으로 바꾸려면 먼저 앞의 Mac에서 `main`을 푸시하고, 새 Mac에서 **설정**의 **프로젝트**를 열어 **이 Mac에 잇기**를 눌러요. 돌고 있는 일이 있으면 Mac도 앱 폴더도 바꾸지 못해요. 만들던 사본은 앞의 Mac에만 있어서, 다른 Mac으로 바꾸면 아직 합치지 않은 것은 처음부터 다시 만들어요. 끊었다가 같은 Mac에 다시 이으면 만들던 것을 이어서 써요.

## 아이디어 모으기

앱의 **아이디어**는 의견을 모아 다듬는 자리예요. 여기서 나눈 말은 누구에게도 결정할 일로 넘어가지 않아요.

1. **아이디어 올리기**: **+** 버튼을 눌러 떠오르는 만큼만 적어요. **기능 맵**에서 제품군이나 제품, 기능을 누르고 올리면 어디에 대한 것인지도 함께 남아요. 올린 사람은 참여자가 돼요. 에이전트가 문제, 제안, 기대로 짧게 정리해요.
2. **의견 더하기**: 의견은 적은 그대로 남고, 컨펌하면 PRD를 쓸 때 전달돼요. 필요 없는 의견은 올린 사람이 **빼기**를 눌러요.
3. **참여하기**: 함께 다듬고 PRD를 확정할 사람이 각자 등록해요. 올린 사람은 처음부터 참여자예요. 올린 사람이나 참여자가 모두 프로젝트에서 나가면 프로젝트의 관리자가 이어받아요.
4. **컨펌하기**: 참여자가 정한 수만큼 모이면 올린 사람이 눌러요. 몇 명이 모여야 하는지는 **설정**의 **누가 결정하나요**에서 골라요. 처음에는 1명이에요.

컨펌한 아이디어에는 의견을 더하지 못해요. 그 뒤의 이야기는 PRD에서 해요.

## PRD 쓰기

PRD는 두 가지로 시작해요.

- **아이디어를 컨펌하기**: 같은 이름의 PRD가 생겨요. **아이디어 보기**를 누르면 어떤 의견에서 나왔는지 볼 수 있어요.
- **작업 바로 시작**: 의견을 모을 것 없이 할 일이 정해졌으면 PRD 화면에서 이름과 할 일만 적어요. **기능 맵**에서 제품군이나 제품, 기능을 누르고 시작해도 돼요. 확정하기 전까지 다른 사람도 **참여하기**를 누를 수 있고, 아이디어처럼 참여자가 정한 수만큼 모여 모두 확정해야 만들기 시작해요.

어느 쪽이든 에이전트가 앱을 살펴본 뒤 아직 정하지 않은 것부터 하나씩 물어요. PRD의 **AI와 이야기하기**를 누르면 옆에 대화가 열려요.

에이전트는 앱 저장소의 파일을 읽기만 해요. 답할 때마다 그때까지 정한 것이 PRD에 옮겨 적혀요. **정할 것**이 남아 있으면 이야기를 이어 가고, 다 정하면 **결정할 일**에 올라가요. 역할이 정해야 하는 것은 에이전트가 여기서 묻지 않고 **결정할 일**로 넘겨요.

에이전트가 정리하고 답하려면 다음이 필요해요.

- [프로젝트에 이은 Mac](#프로젝트의-일을-하는-mac)에 [Claude Code나 Codex](#일을-맡길-에이전트-고르기)가 깔려 있고 로그인해 있어야 해요. 대화는 그 계정의 사용량을 써요.

아이디어와 대화, PRD는 앱 저장소가 아니라 [서버의 데이터 폴더](#기능-맵-보기)에 SQLite로 저장해요. 프로젝트마다 `projects/<프로젝트 id>` 폴더가 하나씩 있고, 조직과 사람, 팀은 모든 프로젝트가 함께 쓰는 `pdd.db`에 있어요. 앱 폴더를 지워도 남아 있어요. PRD는 고칠 때마다 앞의 것을 두고 새로 쌓아요. 올려서 운영하는 서버는 [볼륨을 통째로 백업해요](docs/hosting.md#백업하고-되살리기).

앱 폴더를 다른 곳으로 옮겼으면 **설정**의 **프로젝트**에서 **폴더 다시 고르기**를 눌러 옮긴 폴더를 골라요. 보관한 프로젝트면 먼저 되살려요. 되살리지 않고 **폴더 열기**로 열면 새 프로젝트가 생겨요.

## 올라온 일 결정하기

앱의 **결정할 일**에는 워크스페이스에서 내가 들어간 모든 프로젝트의 결정이 모여요. [프로젝트를 고를 수 있으면](#누가-무엇을-보는지-정하기) 줄마다 프로젝트의 이름이 붙어요. 내가 결정할 것의 개수가 메뉴 옆에 보여요.

사람이 정해야 다음으로 가는 것은 모두 여기로 와요.

| 올라오는 일 | 언제 | 누가 결정해요 |
|---|---|---|
| 역할이 정할 물음 | 이야기하다가 비즈니스나 기술처럼 역할이 정해야 하는 것이 나왔을 때 | 설정에서 그 결정을 맡은 역할 |
| PRD 확정 | 물음의 답이 모두 나오고 PRD를 다 정했을 때 | 참여자 모두 |
| 구현 중 물음 | 만들다가 PRD에도 코드에도 답이 없어서 막혔을 때 | 설정에서 그 결정을 맡은 역할. 맡은 역할이 없으면 참여자 모두 |
| 보고 합치기 | 검사는 통과했지만 화면으로 확인할 규칙이 있거나, 돌려보내면서 적은 것을 고쳤거나, `main`에 합치지 못했을 때 | 참여자 한 명 |
| 멈춘 구현 | 만들지 못했거나, 차례를 기다리거나 만드는 사이에 취소했거나, 운영자가 AI 구현을 꺼 둔 동안 확정했을 때 | 참여자 한 명 |

물음에는 에이전트가 추천하는 답이 적혀 있어요.

- **이대로 정하기**: 추천하는 답을 그대로 두거나 고쳐서 정해요. 답은 PRD에 붙고 에이전트가 규칙과 화면을 그에 맞춰요. 구현 중 물음은 답하면 PRD 확정을 다시 받지 않고 이어서 만들어요. 여러 명이 정하는 물음은 같은 답에 모여야 끝나요.
- **돌려보내기**: 바로 정할 일이 아니면 까닭을 적어요. 그 물음은 대화에서 정하고, 구현 중이었으면 PRD 확정을 다시 받아요.

PRD는 이렇게 결정해요.

- **확정하기**: 이대로 만들어도 된다고 결정해요. 참여자가 모두 확정해야 끝나요.
- **돌려보내기**: 고칠 것을 적으면 에이전트가 PRD를 고쳐 다시 올려요. 고치는 동안에는 결정할 일과 대화창에 고치고 있다고 나와요.
- **즉시 배포**: 승인을 기다리지 않고 배포할지 PRD 아래에서 골라요. 바꾸면 이미 한 확정을 거두고 새로 올라와요. 모두 확정한 뒤에는 바꾸지 못해요. 고르면 `main`에 합치자마자 [배포](#app-store에-배포하기)까지 해요.
- **AI에게 물어보기**: 옆에 대화가 열려요. 묻기만 하면 기다리던 일이 그대로 남고, PRD가 바뀌면 앞의 결정을 거두고 새로 올라와요.

만든 것은 이렇게 결정해요.

- **main에 합치기**: 규칙마다 검사하면서 찍은 화면을 보고 합쳐요. 화면을 찍지 않는 앱이면 `request/<요청 id>` 브랜치를 띄워서 봐요. 속성의 **변경 보기**에서 바뀐 코드도 볼 수 있어요.
- **이어서 만들기**: 그때까지 만든 것과 그사이 바뀐 `main`을 합쳐 이어 가요.
- **돌려보내기**: 고칠 것을 적으면 에이전트가 그것부터 고치고 다시 검사해요. 고친 것은 저절로 합치지 않고 다시 올라와요. PRD의 규칙과 어긋나는 것을 적으면 고치지 않고 물어요.

## 확정한 PRD를 앱으로 만들기

참여자가 모두 확정하면 에이전트가 앱 저장소의 사본에서 PRD대로 만들어요. 확인이 모두 끝나면 저절로 `main`에 합쳐서 맵에도 나와요. 만드는 동안 앱 저장소의 `main`과 작업 폴더는 바뀌지 않아요. 어디까지 왔는지는 **PRD**에서 요청의 이름 옆에 나와요.

프로젝트에 이은 Mac에서 앱의 `mise run check`가 통과해야 해요. 시뮬레이터를 함께 쓰니 프로젝트마다 한 번에 하나만 만들고 나머지는 차례를 기다려요.

1. **사본 만들기**: 이은 Mac에 앱 저장소의 git 워크트리를 만들고 PRD를 `product/prd/<요청 id>.json`에 적어요. 브랜치는 `request/<요청 id>`예요. 그 Mac의 `~/.pdd/copies/<프로젝트 id>/<요청 id>`에 있어요.
2. **만들기**: 에이전트가 `pdd-swift` 플러그인의 순서대로 코드와 테스트를 써요. 검사에 쓰는 설정이나 PRD를 고치면 커밋하기 전에 되돌리고 다시 만들게 해요.
3. **검사하기**: 에이전트의 말만 믿지 않고 러너가 `mise run check`를 다시 돌려요. PRD의 규칙이 그대로 맵에 있는지, 테스트로 확인할 규칙마다 통과한 테스트가 있는지, 화면으로 확인할 규칙마다 이미지가 있는지도 봐요. 걸리면 까닭을 에이전트에게 돌려줘서 두 번까지 고치게 해요.
4. **합치기**: 앱 저장소의 `main`에 합치고 테스트 결과를 앱 폴더로 옮겨요. 앱 폴더에서 `main`을 보고 있으면 파일도 바뀌어서 맵에 바로 나와요. 만드는 사이에 `main`이 바뀌었으면 먼저 합쳐 보고 다시 검사해요. 원격 저장소에는 올리지 않아요.

**과정 보기**를 누르면 에이전트가 한 말과 읽고 고친 파일, 돌린 명령, 막힌 까닭이 옆에 차례로 나와요. 고친 파일을 누르면 적은 내용이 펼쳐져요. Codex는 고친 파일의 이름만 알려 줘요. 다 만든 뒤에도 볼 수 있어요.

검사를 통과하면 **변경 보기**에서 바뀐 파일과 줄을 PR처럼 봐요. `main`에 합친 뒤에도 그 요청이 바꾼 것만 나와요.

다음 때는 저절로 합치지 않고 `request/<요청 id>` 브랜치에 두고 [결정할 일](#올라온-일-결정하기)에 올려요.

- 화면으로 확인할 규칙이 있어요.
- 돌려보내면서 적은 것을 고쳤어요.
- 앱 폴더에서 커밋하지 않은 변경과 겹쳐요. 그 변경을 커밋하거나 되돌린 뒤에 합쳐요.

만들지 못하면 까닭과 함께 결정할 일에 올리고 멈춰요. 서버나 이은 Mac이 꺼져서 멈춘 것은 다시 켜면 저절로 이어서 만들어요. 기다리던 요청의 차례도 그대로예요. 만드는 사이에 PRD가 바뀌었을 때는 바뀐 PRD를 확정하면 이어서 만들어요. 운영자가 AI 구현을 꺼 둔 동안 확정한 것은 다시 켜진 뒤에 사람이 시작해요.

이은 Mac에서만 다른 시뮬레이터를 쓰려면 그 Mac에 있는 앱 저장소의 `mise.local.toml`에 적어요. 사본에도 같은 설정을 써요.

```toml
[env]
DESTINATION = "platform=iOS Simulator,name=iPhone 18 Pro"
```

### 0.0.4까지의 앱 고치기

0.0.4까지의 `pdd init`으로 만든 앱은 다음을 한 번 고쳐요. 시뮬레이터를 고를 때는 `DESTINATION` 대신 `SIMULATOR = "iPhone 18 Pro"`로 적어요.

1. [템플릿의 `mise.toml.tmpl`](template/swift/mise.toml.tmpl)에서 `structure`, `map`, `docs` 태스크를 옮겨 적고, `[env]`에 `TEST_RESULTS = ".build/dd-test/Logs/Test"`와 `SDK = "iphonesimulator"`를 더해요.
2. `[tools]`의 `http:codemap`을 `http:pdd`로 바꿔요. 적는 법은 [명령](#명령)에 있어요.
3. `package.json`, `package-lock.json`, `.npmrc`와 `map:live` 태스크를 지우고, `start` 태스크에는 `tuist generate`만 남겨요.
4. `.gitignore`에 `mise.local.toml`을 더해요.
5. [App Store에 배포하려면](#app-store에-배포하기) 같은 `mise.toml.tmpl`에서 `archive` 태스크를 옮겨 적고, 버전을 빌드 설정에서 읽게 해요. 템플릿의 [`Settings.swift`](template/swift/Tuist/ProjectDescriptionHelpers/Settings.swift)에 있는 `MARKETING_VERSION`과 `CURRENT_PROJECT_VERSION`, [`Modules.swift`](template/swift/Tuist/ProjectDescriptionHelpers/Modules.swift)에 있는 `versions`와 그것을 쓰는 줄을 옮기면 돼요.
   앱의 서버도 배포하려면 [`AppTarget.swift`](template/swift/Tuist/ProjectDescriptionHelpers/AppTarget.swift)의 `ServerURL`과 `Settings.swift`의 `SERVER_URL`도 템플릿처럼 바꾸고, `lint` 태스크에서 `pdd compatible`을 부르는 줄을 옮겨요.
6. `.claude/settings.json`에서 마켓플레이스 `pdd`의 `ref`를 `v0.0.5`처럼 지금 쓰는 `pdd`의 태그로 바꿔요. 만들기가 쓰는 스킬이 여기서 와요.

## App Store에 배포하기

`main`에 합친 기능에는 **배포**가 나와요. 요청의 참여자가 누르면 이은 Mac이 앱을 빌드해 올리고 바로 심사에 내요. 심사를 통과하면 저절로 App Store에 나가요. 앱이 부르는 서버는 [앱보다 먼저 배포해요](#앱의-서버-배포하기).

### 배포 설정하기

프로젝트의 관리자가 한 번만 해요.

1. App Store Connect에 앱을 만들어요. 번들 ID는 앱 저장소의 것과 같아야 해요. 스크린샷과 설명, 앱 심사 정보처럼 처음 심사에 필요한 것도 여기서 채워요.
2. 앱 저장소에 앱 아이콘을 넣어요. `pdd init`이 만든 앱에는 아이콘이 없고, 아이콘이 없으면 Apple이 받지 않아요.
3. App Store Connect의 **사용자 및 액세스**에 있는 **통합**에서 팀 키를 만들고 `.p8` 파일을 받아요. 서명에 쓸 인증서까지 만들어야 해서 관리 권한이 필요해요.
4. Nod의 **설정**에 있는 **배포**에서 키를 잇고 배포할 앱을 골라요. **이 버전의 새로운 기능**에 적을 글도 여기서 정해요.

`.p8` 파일은 서버에 남기지 않고 이은 Mac의 `~/.pdd/keys`에만 둬요. 다른 Mac으로 바꾸면 키를 다시 이어요.

### 앱의 서버 배포하기

앱 저장소의 `Server/`는 고객의 [Fly.io](https://fly.io) 계정에 올려요. 서버의 비용은 그 계정에 나오고 데이터도 거기에 있어요. 프로젝트의 관리자가 한 번 이어요.

1. Fly.io에 가입하고 결제할 카드를 등록해요. 카드가 없으면 Fly.io가 서버를 몇 분 뒤에 꺼요.
2. Fly.io 대시보드에서 조직을 고르고 **Tokens**에서 토큰을 만들어요.
3. Nod의 **설정**에 있는 **배포**에서 **앱의 서버를 올릴 Fly.io**를 누르고, 조직 이름과 토큰을 넣어요. 조직 이름은 대시보드의 주소에서 `fly.io/dashboard/` 뒤에 있어요.

토큰도 이은 Mac의 `~/.pdd/keys`에만 둬요. 서버를 한 번 띄운 뒤에는 이미 나간 앱이 그 주소를 불러서 다른 조직으로 옮기지 못해요.

**배포**를 누르면 다음 순서로 나가요.

1. 같은 커밋의 서버를 띄우고 답하는지 봐요. 뜨지 않으면 앞의 서버로 되돌리고 앱도 내지 않아요.
2. 그 서버의 주소를 넣어 앱을 빌드하고 심사에 내요.

서버만 바뀐 기능은 심사가 필요 없어서 **다음 배포**에서 기다리지 않고 바로 나가요. 앱이 함께 바뀌었으면 앱과 함께 나가요.

이미 나간 앱은 새 서버도 불러요. 예전 앱이 쓰던 요청을 없애거나 칸을 바꾸면 `mise run lint`가 만들 때 막고, 배포하기 전에도 한 번 더 막아요. 이럴 때는 예전 요청을 두고 새 요청을 더해요.

서버는 도쿄에서 한 대로 돌아요. Fly.io에는 서울이 없어요. 새로 배포할 때는 한 대를 바꿔 끼우느라 잠깐 끊겨요. 서버가 쓰는 비밀 값은 Fly.io의 그 앱에 **Secrets**로 넣어요.

### 앱의 데이터베이스

처음 배포할 때 Fly.io의 [관리형 Postgres](https://docs.fly.io/mpg)를 앱마다 하나 만들어 서버에 이어요. 만드는 데 몇 분 걸려요. 데이터는 서버가 아니라 여기에 있어서 서버를 새로 띄우거나 서버가 고장 나도 남아요. Postgres는 두 대로 돌아서 한 대가 고장 나면 다른 한 대로 넘어가요.

처음에는 월 $4인 Developer 요금제로 만들어요. 실제 사용자의 데이터를 받기 시작하면 Fly.io 대시보드에서 Basic으로 올려요.

| | Developer | Basic |
| --- | --- | --- |
| 요금 | 월 $4 | 월 $38에 저장 공간 1GB마다 $0.28 |
| 저장 공간 | 5GB까지 | 1TB까지 |
| 백업 | 하루 한 번, 1일 보관 | 10일 보관 |
| 원하는 시점으로 되돌리기 | 안 돼요 | 돼요 |

잘못 만든 기능이 데이터를 지우면 두 대에서 함께 지워져요. 지우기 바로 앞으로 되돌리는 일은 Basic부터 할 수 있어요. Basic에서 Developer로는 내리지 못해요.

서버가 뜨지 않아 앞의 서버로 되돌려도 새 서버가 이미 바꾼 테이블은 그대로 남아요.

### 앱의 서버를 Postgres로 옮기기

서버가 데이터를 SQLite 파일에 저장하는 앱은 배포되지 않아요. 새 서버가 뜰 때마다 파일이 사라지기 때문이에요. `Server/package.json`에 `pg`가 없으면 다음을 한 번 고쳐요.

1. [템플릿의 `Server`](template/swift/Server)에서 `src/core/core.ts`, `src/core/database.ts`, `src/main.ts`, `src/openapi.ts`와 `test/` 폴더를 옮겨요.
2. `Server`에서 `npm install pg@8.23.1`과 `npm install --save-dev @electric-sql/pglite@0.5.17 @electric-sql/pglite-socket@0.2.20 @types/pg@8.23.1`을 돌려요.
3. `migrations`의 파일을 Postgres의 SQL로 고쳐요. 이미 내놓은 파일을 고치면 검사에 걸리니 이번에는 `main`에서 바로 고쳐 커밋해요.
4. `store`에서 `database.prepare`로 읽고 쓰던 것을 `await database.query`로, `transaction`을 `await transaction`으로 바꿔요. SQL의 `?`는 `$1`, `$2`로 적어요.
5. `mise.toml`의 `serve` 태스크가 `test/serve.ts`를 띄우게 해요.

### 심사 중에 누른 배포

App Store에는 한 번에 한 버전만 심사에 낼 수 있어요. 심사 중인 버전이 있을 때 누른 것은 **다음 배포**에 쌓이고, 심사가 끝나면 모아서 한 버전으로 바로 내요. 내기 전에는 **빼기**로 뺄 수 있어요.

앱은 `main`에서 빌드하니 먼저 합친 기능은 누르지 않아도 함께 나가요. 이런 기능에는 **함께 나가요**가 붙어요.

버전은 1.3.0 다음에 1.4.0처럼 가운데 수를 하나씩 올려요. App Store Connect에 아직 내지 않은 버전이 있으면 그 버전을 써요.

심사 상태는 1분마다 App Store Connect에서 읽어요. App Store Connect에서 직접 심사에 냈어도 그 심사가 끝날 때까지 기다려요.

### 반려되거나 멈췄을 때

반려되거나 빌드하지 못하면 까닭을 보여 주고 멈춰요. 저절로 다시 내지는 않아요.

- 스토어에 적은 정보가 문제면 App Store Connect에서 고친 뒤 **다시 제출**을 눌러요.
- 서버가 문제면 고친 기능을 `main`에 합치고 **배포**를 눌러요. Fly.io에 닿지 못했던 것이면 **다시 배포**나 **다시 제출**만 눌러요.
- 앱이 문제면 고친 기능을 `main`에 합치고 **배포**를 눌러요. 반려된 것과 묶어 같은 버전으로 다시 내요.

## 일을 맡길 에이전트 고르기

정리와 대화, PRD 쓰기, 만들기는 고른 에이전트 하나가 맡아요. 처음에는 Claude Code예요. 프로젝트의 관리자가 맥앱의 **설정**에서 프로젝트마다 하나를 골라요.

| 에이전트 | 이은 Mac에 필요한 것 | 만들 때 |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | `claude`가 깔려 있고 로그인해 있어야 해요 | 앱에 깐 `pdd-swift` 플러그인을 쓰고 `mise run check`까지 스스로 돌려요 |
| [Codex](https://developers.openai.com/codex/cli) | ChatGPT 앱이나 `codex`가 깔려 있고 로그인해 있어야 해요 | 러너에 든 `pdd-swift`의 스킬을 읽어요. 샌드박스에서 `mise`를 돌릴 수 없어서 검사는 러너만 돌려요 |

하고 있던 일은 하던 에이전트가 마쳐요. 이야기하다가 바꾸면 새 에이전트에게 나눈 말을 처음부터 들려줘요.

Codex의 샌드박스는 대화할 때 앱 폴더를 읽기만 하게 하고, 만들 때는 앱의 사본만 고치게 해요. 그 밖에 읽을 수 있는 것은 러너에 든 스킬, 시스템 도구, `/tmp` 아래의 파일이에요.

## 알림 받기

**설정**의 **알림**에서 켜요. 내가 들어간 모든 프로젝트의 알림이 떠요. 맥에서는 창을 모두 닫아도 앱이 켜져 있으면 뜨고, iPhone과 iPad에서는 앱을 쓰는 동안 떠요.

다음 일이 생기면 알림이 떠요. 지금 보고 있는 화면의 일은 알리지 않아요. [프로젝트를 고를 수 있으면](#누가-무엇을-보는지-정하기) 어느 프로젝트의 일인지도 적혀요.

- 내가 결정할 일이 올라왔어요.
- 에이전트가 답을 마쳤어요.
- 에이전트가 답이나 PRD 정리를 마치지 못하고 멈췄어요.
- 내가 참여한 기능이 App Store나 서버에 나갔거나, 배포가 멈췄어요.

알림을 누르면 그 프로젝트를 보고 있는 창에서 그 일을 하는 자리가 열려요. 그런 창이 없으면 같은 워크스페이스의 창에서 열리고, 그것도 없으면 새 창이 떠요. 앱 아이콘에는 모든 워크스페이스에서 내가 결정할 일을 더한 수가 나와요.

프로젝트 하나의 알림만 끄려면 **설정**의 **프로젝트**에서 **이 프로젝트 알림 끄기**를 켜요. 맥과 iPad에서는 왼쪽 목록의 프로젝트를 오른쪽 클릭하거나 길게 누르고, iPhone에서는 왼쪽 위의 네모를 눌러 나온 프로젝트를 길게 눌러도 돼요. 알림을 꺼도 결정할 일의 수에는 그대로 들어가요.

## 누가 결정하는지 정하기

앱의 **설정**에서 프로젝트의 이름 아래에 있는 **사람**과 **역할**을 채우고, **누가 결정하나요**에 어떤 일을 어느 역할 몇 명이 결정하는지 적어요. 비즈니스와 기술은 미리 적혀 있고, 결정을 더하거나 언제 넘길지를 고칠 수 있어요. 에이전트는 여기에 적힌 글을 읽고 넘길지 정해요. 처음에는 프로젝트를 만든 사람이 혼자 모두 결정해요. 프로젝트의 관리자만 바꿔요.

결정할 사람이 모자라게 규칙이나 역할을 바꾸는 것은 서버가 받지 않아요. 사람은 하나뿐인 관리자가 아니면 언제든 빼거나 스스로 나갈 수 있고, 그래서 모자라게 된 곳은 설정에 나와요. 혼자 맡던 일은 프로젝트의 관리자가 이어받아요. 바꿀 때마다 누가 바꿨는지와 함께 `pdd.db`에 쌓여요.

## 누가 무엇을 보는지 정하기

프로젝트는 저마다 사람과 역할, 결정 표, 에이전트를 따로 가져요. 워크스페이스는 프로젝트와 사람을 모아 두는 곳이고, 조직은 워크스페이스를 묶어요. 한 서버에 조직이 여럿 있어도 다른 조직이 있는지는 알 수 없어요.

| 누구 | 보는 것 | 정하는 것 |
|---|---|---|
| 조직의 관리자 | 조직의 모든 사람과 그 사람이 들어간 곳 | 조직의 이름과 관리자, 새 워크스페이스. 조직의 모든 워크스페이스에서 관리자예요 |
| 워크스페이스의 관리자 | 모든 프로젝트의 이름과 관리자, 사람 수 | 워크스페이스의 이름과 사람. 어느 프로젝트에나 관리자로 들어가요 |
| 워크스페이스의 구성원 | 열린 프로젝트의 이름과 관리자, 사람 수 | 열린 프로젝트에 스스로 들어가요 |
| 프로젝트의 관리자 | 그 프로젝트의 모든 것 | 프로젝트의 이름과 누가 볼 수 있는지, 사람과 역할, 결정 표, 에이전트, 일을 할 Mac |
| 프로젝트에 들어간 사람 | 그 프로젝트의 모든 것 | 맡은 역할의 결정 |

- [로그인한 사람](#로그인하기)은 누구나 **조직 만들기**로 조직을 만들어요. 이름이 같은 워크스페이스가 하나 함께 생기고, 만든 사람이 관리자가 돼요.
- 조직을 관리하면 **설정**에 그 조직이 나와요. **조직**에서 이름을 바꾸고, **모든 사람**에서 누가 어디에 있는지 보고 내보내요. 사람마다 있는 **관리자**를 누르면 조직의 관리자로 올리거나 내려요. 마지막 관리자는 그만두거나 나갈 수 없어요.
- 조직의 관리자는 **워크스페이스 만들기**로 워크스페이스를 더해요. 새 워크스페이스에는 조직의 관리자가 모두 들어가요.
- **조직 만들기**와 **워크스페이스 만들기**는 맥과 iPad에서 왼쪽 위의 이름을, iPhone에서 왼쪽 위의 네모를 누르면 나와요. 네모가 없으면 **설정**의 왼쪽 위에 있는 **다른 곳으로 가기**를 눌러요.
- 프로젝트는 초대한 사람만 보는 채로 생겨요. 관리자가 **설정**의 **프로젝트**에서 워크스페이스 모두에게 열 수 있어요.
- 볼 수 없는 프로젝트는 없는 프로젝트와 똑같이 답해서 있는지도 알 수 없어요. 다만 앱 저장소는 이은 Mac에, 나머지 데이터는 서버에 있어서 그 Mac이나 서버를 다루는 사람에게는 숨기지 못해요.
- 프로젝트의 관리자가 초대한 사람은 그 프로젝트만 보는 손님이에요. 워크스페이스의 관리자가 초대하면 구성원도 돼요.
- 맥과 iPad에서는 왼쪽 목록에 프로젝트가 나오고, iPhone에서는 왼쪽 위에 네모가 나와요. 프로젝트 하나에만 들어간 손님에게는 고를 것이 없어서 나오지 않아요. 목록에서 고른 프로젝트는 같은 창에서 열려요. 다른 워크스페이스는 맥과 iPad에서 왼쪽 위의 이름을 눌러 열고, iPhone에서는 네모를 눌러 프로젝트와 워크스페이스를 모두 골라요.
- 새로 들어가거나 관리자로 들어가거나 되살릴 프로젝트가 있으면 왼쪽 위 메뉴와 프로젝트를 고르는 화면에 **프로젝트 둘러보기**가 나와요. 여기서 들어가거나, 들어가 있던 프로젝트를 되살리면 바로 열려요.
- 다 쓴 프로젝트는 관리자가 **설정**의 **프로젝트**에서 보관해요. 모두의 목록에서 사라지고, 되살리면 사람과 규칙, 기다리던 결정이 그대로 돌아와요. 같은 조직의 다른 워크스페이스도 관리하면 같은 자리에서 그곳으로 옮겨요.
- 프로젝트에 들어간 사람은 누구나 이은 Mac에서 AI에게 일을 시키고 `main`에 합칠 수 있어요.

## 로그인하기

앱에서 **GitHub으로 로그인**을 누르면 브라우저가 열려요. 거기서 로그인을 마치면 앱으로 돌아와요. Nod는 누구인지만 확인하고 저장소나 이메일을 볼 권한은 받지 않아요.

개발용 서버는 진짜 GitHub 대신 함께 뜬 가짜 GitHub으로 보내요. 비밀번호는 묻지 않아요. 화면에 나온 사람 가운데 하나를 고르거나 로그인 이름을 적으면 돼요. 여러 사람으로 써 보려면 로그아웃하고 다른 사람을 골라요.

처음 로그인하면 들어간 곳이 없어요. **조직 만들기**를 눌러 새로 시작하거나 **초대 코드 넣기**를 눌러 초대받은 곳에 들어가요.

- 초대 코드는 관리자가 만들어요. **설정**의 **사람**이나 **구성원**에서 이름을 적어 더하면 바로 코드가 나와요. 워크스페이스에 이미 있는 사람은 코드 없이 프로젝트에 바로 더해요.
- 이미 들어간 곳이 있으면 프로젝트를 고르는 화면이나 왼쪽 위 메뉴에 **초대 코드 넣기**가 있어요. 코드는 7일 동안 한 번 쓸 수 있고, 다시 만들면 앞의 것은 쓸 수 없어요. 코드를 만든 사람이 더는 그 자리에 초대할 수 없으면 그 코드도 쓸 수 없어서, 관리자가 새로 만들어요.
- 이름은 처음 로그인할 때 GitHub에서 가져와요. 그 뒤로는 **설정**의 **내 계정**에서 바꿔요.

[프로젝트에 이은 Mac](#프로젝트의-일을-하는-mac)은 로그인한 앱이 Mac을 알리고 받은 열쇠로 일을 받아요. 로그아웃하거나 프로젝트에서 나가면 그 열쇠로는 더 일하지 못해요.

## 운영자 화면 쓰기

서비스를 운영하는 사람이 브라우저로 여는 화면이에요. 누가 서비스를 쓰는지 보고, 문제가 있는 조직이나 사람을 멈춰요. 고객이 쓰는 기능을 끄고 켜기도 해요. 고객에게는 내놓지 않고 앱에도 없어요.

| 화면 | 보는 것 | 바꾸는 것 |
|---|---|---|
| **조직** | 관리자, 워크스페이스와 프로젝트와 사람의 수, 마지막으로 쓴 때, 따로 정한 기능 | 멈추기, 되살리기, 지우기 |
| **사람** | GitHub에서 쓰는 이름, 이름, 들어간 조직, 마지막으로 접속한 때 | 멈추기, 되살리기, 지우기 |
| **기능** | 고객이 쓰는 기능마다 모두에게 켜 뒀는지, 따로 정한 조직은 어디인지 | 모두에게 끄고 켜기, 한 조직에만 다르게 정하기 |
| **기록** | 어느 운영자가 언제 무엇을 왜 바꿨는지 | |

- 바꿀 때는 까닭을 꼭 적어요. 적은 까닭은 운영자만 봐요.
- 멈춘 것만 지울 수 있어요. 이름을 그대로 적어야 지워져요. 지운 조직은 백업에서만 되찾을 수 있어요.

워크스페이스와 프로젝트, Mac의 이름은 나오지 않아요. 아이디어, 대화, PRD, 코드도 나오지 않아요. 운영자 서버에 읽는 길이 없어서 화면을 고쳐도 볼 수 없어요.

이 저장소를 [빌드한](#빌드하기) 뒤에 띄워요.

1. 개발용 서버를 띄워요.

   ```sh
   mise run dev
   ```

2. 다른 터미널에서 운영자 화면을 띄워요.

   ```sh
   mise run admin
   ```

3. 브라우저에서 `http://127.0.0.1:5173`을 열고 **GitHub으로 로그인**을 눌러요.
4. 가짜 GitHub에 `operator`를 적고 로그인해요. 다른 이름으로 로그인하면 운영자가 아니라고 나와요.

화면을 고치면 브라우저에 바로 나와요. 운영자 서버의 API를 고쳤으면 둘 다 다시 띄워요.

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

PR을 열거나 main에 푸시하면 GitHub Actions가 Linux 러너에서 같은 `mise run check`를, macOS 러너에서 맥앱의 테스트와 iPhone, iPad용 빌드, 앱 템플릿의 검사를 돌려요. 올려서 운영할 이미지도 만들어 띄워 봐요.

에이전트가 따를 지침은 `CLAUDE.md`와 `.claude/rules/`에 있어요. `.claude/hooks/`의 훅은 에이전트가 TypeScript 파일을 고칠 때마다 린트 위반과 새로 늘어난 주석을 알려 줘요.

### 템플릿

`template/<플랫폼>/`의 파일이 그대로 앱 저장소에 깔려요. 이름과 내용의 빈칸만 바뀌어요.

| 템플릿에 적는 것 | 앱 저장소에 깔리는 것 |
|---|---|
| 이름이 `dot-`으로 시작하는 파일과 폴더 | `.`으로 시작해요 |
| 이름이 `.tmpl`로 끝나는 파일 | `.tmpl`을 떼요 |
| 이름이 `.mac.swift`나 `.ios.swift`로 끝나는 파일 | 앱이 도는 기기의 것만 `.swift`로 깔려요 |
| `__NAME__` | 앱 이름 |
| `__BUNDLE__` | 번들 ID의 앞부분 |
| `__PDD_VERSION__` | `pdd init`을 돌린 PDD의 버전. 앱은 같은 버전의 `pdd`, 스캐너, 플러그인을 받아요 |

`dot-`과 `.tmpl`은 이 저장소에서 git과 mise가 템플릿을 설정으로 읽지 않게 하려고 써요.

앱의 `.swiftlint.yml`에 커스텀 규칙을 더하면 `template/tests/test_swiftlint_rules.py`에 잡을 줄과 두어야 할 줄을 함께 적어요. 하나라도 빠지면 테스트가 실패해요.

템플릿을 고치면 깔린 앱의 검사도 돌려요. `mise run check`에는 서버의 검사만 들어 있고, 앱까지 모두 보는 `mise run template-app`은 macOS에서 `mise run pack`을 한 뒤에 돌려요. iPhone 앱의 뼈대는 `mise run template-app ios`로 봐요.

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

서버 하나가 프로젝트를 모두 맡아요. 사람과 프로젝트의 목록은 서버가 들고, 나머지 기능은 프로젝트마다 앱을 하나씩 띄워 `/projects/<id>` 아래에 붙여요. 그래서 한 프로젝트의 기능은 다른 프로젝트를 몰라요. 기능은 `features`에 마이크로 피처로 나눠 두고, 바깥을 잇는 구현은 `infrastructure`에 둬요. `test/layers.spec.ts`가 이 모양과 피처 사이의 의존을 검사해요.

앱의 코드가 있어야 하는 일은 러너가 해요. 서버가 시킬 수 있는 일은 `runner/runner.contract.ts`의 `Calls`가 전부이고, 명령이나 경로를 받는 일은 거기에 두지 않아요. 러너가 먼저 서버에 물으니 Mac의 포트를 열지 않아도 돼요.

```
node/src/
├── main.ts                            pdd 명령의 진입점
├── cli/                               명령마다 파일 하나. 인자를 읽고 끝날 코드를 돌려줘요. check와 openapi만 서버 모듈을 불러요
├── hosted.ts                          올려서 운영하는 서버의 진입점. 설정을 환경 변수에서 읽고, 빠지거나 틀린 것이 있으면 뜨지 않아요
├── dev/                               개발용 서버의 진입점과 가짜 GitHub. 내보내는 묶음에는 들어가지 않아요
├── runner/                            이은 Mac에서 도는 러너. 서버는 여기서 runner.contract.ts만 봐요
├── settings.ts                        서버를 띄우는 쪽이 정하는 데이터 폴더, 고객과 운영자의 주소, 운영자, GitHub의 클라이언트
├── prepared.ts                        진입점마다 똑같이 쓰는 서버. 다른 이름으로 온 요청과 오래된 앱, 너무 큰 글을 먼저 걸러요
├── server.module.ts                   서버 전체의 루트 모듈
├── app.module.ts                      프로젝트 하나를 맡는 루트 모듈
├── admin.module.ts                    운영자의 서버의 루트 모듈. 공용 데이터베이스와, 프로젝트를 닫고 지우는 것만 받아요
├── project-apps.ts                    프로젝트마다 앱을 띄우고, 들어간 사람이 부른 것만 넘겨요
├── empty-project.ts                   프로젝트 없이 물어도 되는 명령에 빌려줄 빈 서버와 빈 프로젝트
├── place.ts                           프로젝트가 어느 조직의 것이고 데이터를 어디에 두는지
├── commands/                          check와 openapi가 서버 모듈의 서비스를 불러서 하는 일
├── features/                          마이크로 피처. 피처마다 <이름>.module.ts, .service.ts와 HTTP로 받는 .controller.ts
│   ├── directory/                     /api/directory, /api/projects  누가 어느 프로젝트에 들어가는지 정해요
│   ├── runner/                        /api/runners, /api/projects/:id/runner, /runner  Mac을 프로젝트에 잇고, 코드가 있어야 하는 일을 Mac 포트로 시켜요
│   ├── admin/                         운영자의 서버에서 /api/operator, /api/organizations, /api/people, /api/switches, /api/audit  조직과 사람을 멈추고 되살리고 지우고, 기능을 끄고 켜고, 바꾼 일을 모두 남겨요
│   ├── feature-switch/                운영자가 꺼 둔 기능인지와 그 까닭을 알려요. 기능을 맡은 피처가 일을 하기 전에 물어요
│   ├── archive/                       /api/projects/:id/archive  하고 있는 일이 없는 프로젝트를 보관하고 그 앱을 닫아요
│   ├── membership/                    /api/workspaces  워크스페이스를 만들고, 누가 있고 어떤 프로젝트가 있는지 보여 주고, 사람을 들이고 내보내요
│   ├── organization/                  /api/organizations  조직을 만들고, 조직의 모든 사람을 한자리에서 보고 관리자로 올리고 내보내요
│   ├── overview/                      GET /api/workspaces/:id/tasks와 /works, /api/notices, /api/live  여러 프로젝트의 것을 RunningProjects 포트로 물어 모아요
│   ├── product-definition/            러너가 보낸 제품 정의를 받아 둬요
│   ├── code-structure/                러너가 보낸 코드의 구조를 검사해 받아 둬요
│   ├── product-map/                   GET /api/map  둘을 합쳐 맵을 계산해요
│   │   └── product-map-<역할>.ts        NestJS를 모르는 계산 (merge, validate, abstract, details, view)
│   ├── remote-flag/                   GET /api/flags       코드의 플래그를 FlagSource 포트로 원격에 물어요
│   ├── idea/                          /api/ideas  아이디어를 IdeaWriter 포트로 정리해 의견을 모으고, 올린 사람이 컨펌한 것만 요청으로 넘겨요
│   ├── feature-request/               컨펌한 아이디어와 바로 시작한 작업을 PRD를 쓸 요청으로 쌓아 둬요
│   ├── request-intake/                /api/requests/direct  아이디어 없이 작업을 바로 시작하고, 시작한 것을 지워요
│   ├── request-chat/                  /api/requests/:id/chat  요청을 ChatAgent 포트로 에이전트와 이야기하며 구체화해요
│   ├── request-prd/                   /api/requests/:id/prd  대화에서 정한 것을 PrdWriter 포트로 옮겨 적고, 규격에 맞는지와 더 정할 것을 봐요
│   ├── team/                          /api/team  사람과 역할, 누가 무엇을 결정하는지를 정해 두고, 누구인지 아는 사람만 들여보내요
│   ├── agent/                         /api/agent  일을 맡길 에이전트를 고르고, 지금 쓸 수 있는지 봐요
│   ├── sign-in/                       GitHub 포트로 누가 로그인했는지 확인해요. 그 사람을 받을지는 부른 피처가 정해요
│   ├── account/                       /sign-in/github, /api/session, /api/account  GitHub이 확인한 사람을 기억해 두고, 초대받은 자리에 들여보내요
│   ├── task/                          /api/tasks  사람이 결정해야 하는 일을 올리고, 결정할 수 있는 사람의 결정만 받아요
│   ├── request-status/                /api/requests/statuses  흩어진 상태를 모아 요청이 어디까지 왔고 무엇을 할 수 있는지 정하고, 목록에 보일 대로 묶어요
│   ├── place-plan/                    GET /api/plans  맵의 자리마다 어떤 아이디어와 바로 시작한 작업이 붙었는지 모아요
│   ├── live/                          프로젝트에서 바뀐 것의 주제를 /api/live에 전해요
│   ├── notice/                        /api/mute  에이전트가 멈추고 사람을 기다리는 일 가운데 누구에게 무엇을 알릴지 정하고, 알림을 끄게 해요
│   ├── request-build/                 /api/requests/:id/build  확정한 PRD를 AppWorkspace와 BuildAgent 포트로 만들고, 규칙마다 통과한 테스트가 있는지 봐요
│   ├── request-deploy/                /api/requests/:id/deploy  만든 것을 어떻게 배포할지 PRD를 확정하기 전에 골라요
│   ├── release/                       /api/release  배포할 것을 쌓아 두었다가 심사가 비면 모아서 AppStore 포트로 내고, 심사가 어디까지 갔는지 따라가요. 앱의 서버는 AppHost 포트로 먼저 띄워요
│   └── event-metric/                  GET /api/metrics     코드의 이벤트를 MetricSource 포트로 원격에 물어요
├── infrastructure/
│   ├── github/                        GitHub 포트를 GitHub의 HTTP API로 구현해요
│   ├── sqlite/                        서버를 다시 띄워도 남아야 하는 것을 SQLite 파일에 둬요
│   ├── runner/                        Agents, AppHost, AppWorkspace, AppStore, FlagSource, MetricSource를 이은 Mac에 시켜서 구현해요. 아래의 구현은 러너가 써요
│   ├── agent/                         에이전트를 부르기 전에 볼 것과, 함께 쓰는 지시문을 둬요
│   ├── claude/                        IdeaWriter, ChatAgent, PrdWriter, BuildAgent를 Mac에 깔린 Claude Code로 구현해요
│   ├── codex/                         같은 네 가지를 Mac에 깔린 Codex로 구현해요
│   ├── process/                       명령이 한 줄씩 내놓는 JSON을 읽고, 프로세스가 띄운 자식까지 함께 끝내요
│   ├── workspace/                     AppWorkspace를 앱 저장소의 git 워크트리와 mise로 구현해요
│   └── remote/                        FlagSource, MetricSource의 구현을 앱 저장소의 환경 변수를 보고 골라요
│       ├── app-host/                  AppHost를 Fly.io의 API와 flyctl로 구현해요
│       ├── app-store/                 AppStore를 App Store Connect API와 앱의 mise 태스크로 구현해요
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

서버 전체의 엔드포인트예요.

| 엔드포인트 | 하는 일 |
|---|---|
| `GET /sign-in/github`, `GET /sign-in/github/callback` | 앱이 연 브라우저를 GitHub에 보냈다가, 한 번만 쓰는 코드를 붙여 앱으로 돌려보내요. OpenAPI에는 적지 않아요 |
| `GET`, `POST`, `DELETE /api/session` | 로그인한 사람을 내놓고, 브라우저에서 받은 코드로 로그인하고, 로그아웃해요 |
| `PUT /api/account` | 내 이름을 바꿔요 |
| `POST /api/invites/accept` | 로그인한 사람이 초대 코드로 다른 프로젝트에 들어가요 |
| `GET /api/directory` | 내가 들어간 워크스페이스와 프로젝트를 조직마다 묶어 내놓아요. 프로젝트마다 이은 Mac이 켜져 있는지와 내가 알림을 껐는지도 들어 있어요 |
| `POST /api/workspaces` | 조직에 워크스페이스를 더 만들어요. 조직의 관리자만 불러요 |
| `GET`, `PUT /api/workspaces/:id` | 워크스페이스의 사람과 볼 수 있는 프로젝트를 내놓고 이름을 바꿔요. `/people`로 사람을 더하고 내보내고 관리자로 올려요 |
| `GET /api/workspaces/:id/tasks`, `GET /api/workspaces/:id/works` | 워크스페이스에서 내가 들어간 프로젝트들의 결정과 지금 돌고 있는 일을 모아 내놓아요 |
| `POST /api/organizations` | 조직과 같은 이름의 워크스페이스를 만들고, 부른 사람을 두 곳의 관리자로 둬요. 로그인한 사람이면 누구나 불러요 |
| `GET`, `PUT /api/organizations/:id` | 조직의 이름과 모든 사람을 내놓고 이름을 바꿔요. `/people`로 관리자를 정하고, 사람을 모든 곳에서 내보내고, 초대 코드를 만들어요. 조직의 관리자만 불러요 |
| `GET /api/notices` | 지난번에 물은 뒤로 나를 기다리게 된 일과, 내가 결정할 차례인 것의 수를 워크스페이스마다 내놓아요 |
| `GET /api/live` | 내가 들어간 모든 프로젝트에서 바뀐 것의 주제를 바로 알려요. 앱은 그 주제에 걸린 것만 다시 받아요 |
| `PUT /api/runners/:id` | 내 Mac을 알리고, 그 Mac의 러너가 쓸 열쇠를 받아요 |
| `POST /api/projects` | 내 Mac에 이은 프로젝트를 만들어요 |
| `PUT`, `DELETE /api/projects/:id/runner` | 프로젝트에 내 Mac을 잇거나 연결을 끊어요. 프로젝트의 관리자만 부르고, 하고 있는 일이 있으면 바꾸지 않아요 |
| `POST /runner/turns`, `POST /runner/calls/:id` | 러너가 할 일을 묻고, 진행과 답을 알려요. OpenAPI에는 적지 않아요 |
| `PUT /runner/projects/:id/definition`, `PUT /runner/projects/:id/structure` | 러너가 제품 정의와 스캐너가 읽은 구조를 보내요. OpenAPI에는 적지 않아요 |
| `PUT /api/projects/:id`, `POST /api/projects/:id/join` | 프로젝트의 이름과 누가 볼 수 있는지를 바꾸고, 열린 프로젝트에 들어가요 |
| `POST /api/projects/:id/archive`, `POST /api/projects/:id/restore` | 프로젝트를 보관하고 되살려요. 하고 있는 일이 있으면 보관하지 않아요 |
| `POST /api/projects/:id/move` | 프로젝트를 다른 워크스페이스로 옮겨요. 같은 조직의 두 곳을 모두 관리하는 사람만 불러요 |

프로젝트의 엔드포인트예요. 모두 `/projects/<id>` 아래에 있어요.

| 엔드포인트 | 하는 일 |
|---|---|
| `GET /api/map` | 마지막으로 받은 것으로 계산한 맵과 문제 목록을 내놓아요. 기능과 구성요소, 결합마다 걸린 규칙과 결정, 이어진 것의 이름이 들어 있어요 |
| `GET /api/plans` | 맵의 자리마다 붙은 아이디어와 바로 시작한 작업을 내놓아요. 붙은 것이 없는 자리는 빼요 |
| `GET /api/flags` | 코드에 있는 플래그의 원격 값을 읽어 내놓아요 |
| `GET /api/metrics` | 코드에 있는 이벤트의 지표를 읽어 내놓아요 |
| `GET /api/ideas`, `POST /api/ideas` | 아이디어를 단계마다 묶어 내놓고 새로 받아요. `/opinions`, `/participants/me`로 의견과 참여를 바꿔요 |
| `DELETE`, `PUT /api/ideas/:id/opinions/:opinion` | 의견을 PRD로 넘기지 않게 빼거나 다시 넣어요 |
| `POST /api/ideas/:id/summary` | 아이디어를 다시 정리해요 |
| `POST /api/ideas/:id/confirmation` | 컨펌하고 같은 id의 요청을 열어요 |
| `POST /api/requests/direct` | 아이디어 없이 작업을 바로 시작해요. `/:id/participants/me`로 참여를 바꿔요 |
| `GET /api/requests/statuses` | 요청이 어디까지 왔는지와 지금 할 수 있는 일을 목록에 보일 대로 묶어 내놓아요 |
| `DELETE /api/requests/:id` | PRD와 대화, 만들던 것을 지워요. 아이디어에서 나왔으면 컨펌하기 전으로 돌아가요 |
| `GET /api/requests/:id/chat` | 요청을 두고 나눈 대화를 내놓아요. 쓰고 있는 답도 쓴 만큼 들어 있어요 |
| `POST /api/requests/:id/chat/messages` | 할 말을 보내고 답을 받기 시작해요 |
| `POST /api/requests/:id/chat/reply` | 이야기를 시작하거나 마치지 못한 답을 다시 받아요 |
| `GET /api/requests/:id/prd` | 대화에서 정한 것을 적은 PRD와 더 정할 것을 내놓아요 |
| `POST /api/requests/:id/prd` | 지금까지의 대화를 PRD로 다시 옮겨 적어요 |
| `GET /api/requests/:id/build` | 확정한 PRD를 어디까지 만들었는지 내놓아요 |
| `GET /api/requests/:id/build/steps` | 만들면서 한 일을 차례로 내놓아요 |
| `GET /api/requests/:id/build/changes` | 만들면서 바뀐 파일과, 모두 몇 줄을 더하고 지웠는지 내놓아요 |
| `GET /api/requests/:id/build/shots/:rule` | 화면으로 확인할 규칙이 보이는 이미지를 내놓아요 |
| `POST /api/requests/:id/build` | 만들기 시작하거나 멈춘 것을 이어서 만들어요 |
| `POST /api/requests/:id/build/merge` | 저절로 합치지 않은 것을 사람이 보고 `main`에 합쳐요 |
| `PUT /api/requests/:id/deploy` | 승인을 기다리지 않고 배포할지 골라요 |
| `GET /api/release` | 하고 있는 배포와 다음에 나갈 것, 나간 버전, 마지막으로 본 App Store Connect의 상태를 내놓아요 |
| `POST`, `DELETE /api/release/requests/:id` | `main`에 합친 기능을 배포에 넣거나 내기 전에 빼요 |
| `POST /api/release/retry` | 반려됐거나 멈춘 배포를 다시 해요 |
| `GET`, `PUT /api/release/setting` | 배포할 앱과 새로운 기능에 적을 글을 내놓고 바꿔요 |
| `PUT /api/release/key` | App Store Connect의 열쇠를 이은 Mac에 맡겨요 |
| `PUT /api/release/host` | 앱의 서버를 올릴 Fly.io의 토큰을 이은 Mac에 맡겨요 |
| `POST /api/team/members/:id/invite` | 팀에 더한 사람이 들어올 초대 코드를 만들어요 |
| `GET /api/team/people` | 사람마다 계정과 손님인지를, 관리자에게는 바로 더할 수 있는 사람까지 내놓아요 |
| `GET /api/team` | 사람과 역할, 결정 표를 내놓아요. `/roles`, `/members`, `/policies`, `/idea-quorum`으로 바꿔요 |
| `GET`, `PUT /api/agent` | 고른 에이전트와 고를 수 있는 에이전트를 내놓고, 다른 에이전트로 바꿔요 |
| `GET /api/tasks?requestId=` | 요청 하나에서 사람이 정해야 다음으로 가는 결정을 내놓아요 |
| `GET /api/tasks/:id` | 결정 하나를 내놓아요. 내용이 바뀌어 거둔 것이면 새로 올라온 것을 내놓아요 |
| `POST /api/tasks/:id/votes` | 받아들이거나 고칠 것을 적어 돌려보내요 |
| `PUT /api/mute` | 나에게 오는 이 프로젝트의 알림을 끄거나 켜요 |

- 컨트롤러는 HTTP로 받아 서비스에 넘기고 돌려받은 것을 내놓기만 해요.
- 서비스는 바깥에 맡길 일을 `interfaces`의 포트로 불러요. 어느 구현을 끼울지는 `infrastructure`의 모듈이 정해요.
- 피처는 다른 피처의 모듈을 가져와 그 서비스를 주입받아 써요. `product-map`은 `product-definition`과 `code-structure`의 서비스로 맵을 계산해요.
- 기능은 어느 원격을 읽는지 몰라요. Firebase 응답을 플래그 값과 지표로 바꾸는 일은 `infrastructure/remote/firebase`가 맡고, 어느 것을 읽을지는 `chosen-remote.source.ts`가 앱 저장소의 mise 설정에서 환경 변수를 볼 때마다 정해요. Firebase가 아닌 원격은 같은 꼴로 답하는 다리 서버를 직접 띄워 `PDD_FLAGS_URL`, `PDD_METRICS_URL`로 읽어요. 다리 서버가 답할 꼴은 `plugins/swift/skills/connect-remote/references/map-custom.md`에 있어요.
- 내놓는 모양은 `interfaces`의 `-response`에 적고, `dto`의 클래스가 그것을 OpenAPI로 옮겨요. 앱의 API 코드가 여기서 나와요.
- `commands`는 `pdd`의 명령이에요. 컨트롤러가 HTTP의 입구라면 명령은 터미널의 입구예요. `check`도 서버와 같은 서비스에 넣어 물어서 화면에 나오는 문제와 늘 같아요.
- 단위 테스트는 코드 옆에 `*.spec.ts`로, HTTP로 묻는 테스트는 `test/*.e2e-spec.ts`로 둬요.

### 맥앱

맥앱은 `app/`에 있고 Xcode 27.2가 필요해요. 서버를 먼저 빌드한 뒤 `app` 폴더에서 돌려요.

```sh
mise run build
cd app
mise trust && mise install
mise run generate
mise run build
open ../.build/mac/Build/Products/Release/Nod.app
```

- 서버를 부르는 코드는 손으로 쓰지 않고 서버의 OpenAPI에서 만들어요. 계정과 프로젝트 목록, 여러 프로젝트에서 모은 것은 `PDDServerApi`, 프로젝트 안의 것은 `PDDApi`예요. 서버의 API를 바꿨으면 `mise run generate`를 다시 돌려요.
- 맥앱에는 러너와 러너를 돌릴 Node가 함께 들어가요. 러너를 고쳤으면 `node/`를 다시 빌드해요. `mise run build`가 러너를 다시 모아서 앱에 넣어요.
- 앱은 서버를 띄우지 않아요. 앱을 열기 전에 [개발용 서버를 띄워요](#기능-맵-보기).
- 앱이 붙을 서버의 주소는 빌드할 때 `PDD_SERVER_URL`로 정해요. 주지 않으면 `http://127.0.0.1:3000`이에요.

  ```sh
  PDD_SERVER_URL=https://pdd.example.com mise run build
  ```

- 이미 빌드한 앱을 다른 서버에 붙이려면 앱을 끄고 실행 인자로 주소를 줘요.

  ```sh
  open ../.build/mac/Build/Products/Release/Nod.app --args -server http://127.0.0.1:4000
  ```

- 앱을 고치면서 쓰던 사본을 건드리지 않으려면 실행 인자 `-copies <폴더>`를 줘요. 구현하는 사본을 `~/.pdd/copies` 대신 그 폴더에 둬요.
- 테스트는 `mise run test`로 돌려요.
- `mise run dmg`는 앱을 빌드해서 `.build/dmg`에 dmg로 묶어요.
- iPhone과 iPad에 깔려면 `app/PDD.xcworkspace`를 Xcode로 열어요. PDD 타깃의 **Signing & Capabilities**에서 팀을 고르고, **Build Settings**의 `PDD_SERVER_URL`에 서버의 주소를 적어요. 기기를 골라 실행해요. 프로젝트를 다시 만들면 팀과 주소도 다시 정해요.
- 개발용 서버는 다른 기기에서 열 수 없어요. iPhone과 iPad에서 이 서버를 보려면 시뮬레이터에서 실행해요.
- iPhone과 iPad용으로 빌드되는지는 `mise run ios`로 봐요.

## 서버 올리기

고객이 쓸 서버를 올리고 백업하는 법은 [docs/hosting.md](docs/hosting.md)에 있어요. 이미지에 들어갈 서버가 제대로 뜨고 꺼지는지는 [빌드한](#빌드하기) 뒤에 Docker 없이도 확인할 수 있어요.

```sh
mise run hosted
```

## 내보내기

1. GitHub 저장소의 변수 `PDD_SERVER_URL`에 맥앱이 붙을 서버의 `https://` 주소를 적어요. 한 번 적으면 다음부터는 그대로 써요.

   ```sh
   gh variable set PDD_SERVER_URL --body https://pdd.example.com
   ```

2. `node/package.json`의 `version`을 올려 `main`에 넣어요.
3. 그 커밋에 같은 버전의 태그를 달아 올려요.

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

태그가 올라오면 `.github/workflows/release.yml`이 `pdd`와 스캐너의 묶음, 맥앱을 만들고, 모두 되면 GitHub Release에 올려요. 태그와 `version`이 다르거나 `PDD_SERVER_URL`이 `https://` 주소가 아니면 올리지 않아요.
