# PDD

PDD(Product-Driven Development)로 제품을 만들 때 쓰는 글과 도구예요. 앱 저장소에 복사하지 않고 설치해서 써요.

## 구성

| 자리 | 무엇 | 도는 곳 |
|---|---|---|
| `philosophy.md` | 철학과 결정이에요. 먼저 읽어요 | |
| `node/` | npm 패키지 `@moncher-tongtong/pdd`예요. `pdd` 명령과, 스캐너가 보낸 구조에 제품 정의를 입혀 맵을 계산하고 내놓는 NestJS 서버가 들어 있어요 | Node. 서버가 없으면 로컬 |
| `client/` | 서버가 계산한 맵을 그리는 React 화면이에요. 빌드하면 `node/` 패키지 안에 들어가서 서버가 같이 내보내요 | 브라우저 |
| `local/scanner/swift/` | Swift 코드, 테스트, xcresult에서 구조를 읽는 `codemap`이에요 | 코드가 있는 개발자 컴퓨터와 CI |
| `template/swift/` | `pdd init`이 앱 저장소에 까는 뼈대예요. `pdd init`이 자기 버전의 태그에서 받아 와요. Tuist 프로젝트, 예시 기능, 구조 검사 테스트, 제품 정의가 들어 있어요 | 앱 저장소 |
| `plugins/swift/` | 앱 저장소의 Claude가 제품군, 제품, 기능을 코드 구조로 지키게 하는 플러그인 `pdd-swift`예요. 마켓플레이스는 `.claude-plugin/marketplace.json`이에요 | 앱 저장소의 Claude Code |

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

`pdd start`는 앱의 mise 태스크 `start`를 불러요. 워크스페이스를 만들어 Xcode로 열고, 맵 서버를 띄운 뒤 브라우저를 열고, 코드가 바뀔 때마다 맵을 다시 보내요.

앱이 쓰는 도구는 모두 앱 저장소 안에 버전이 고정돼요. 앱 저장소에서 전역에 깐 `pdd`를 불러도, 앱의 `node_modules`에 있는 버전이 대신 돌아요.

| 도구 | 고정하는 곳 |
|---|---|
| `pdd` (`start`, `serve`, `check`) | 앱의 `package.json` |
| 스캐너 `codemap`, Tuist, xcsift, Node | 앱의 `mise.toml` |

깔리는 것은 다음과 같아요. 이미 있는 파일은 덮어쓰지 않아요.

| 자리 | 무엇 |
|---|---|
| `Project.swift`, `Tuist/` | 앱, 기능, 공용의 세 층으로 나눈 Tuist 프로젝트예요 |
| `App/`, `Core/`, `Features/Hello/` | 뷰와 모델, 테스트, 원격 플래그의 모양을 보여 주는 예시 기능이에요 |
| `Tests/Sources/` | 뷰와 모델의 짝을 검사하는 테스트예요 |
| `UITests/Sources/` | 앱을 직접 움직여 규칙을 확인하고 화면을 남기는 테스트예요 |
| `fastlane/`, `Gemfile` | App Store 심사에 제출하는 순서와 fastlane의 버전이에요 |
| `product/map.json` | 예시 기능을 설명하는 제품 정의예요 |
| `mise.toml` | 도구 버전과 `start`, `generate`, `lint`, `test`, `qa`, `structure`, `map`, `map:live`, `check`, `deploy` 태스크예요 |

## 설치하기

`pdd init`이 만든 앱에는 이미 들어 있어요. 이미 있는 앱 저장소에 넣을 때 써요.

서버와 화면은 npm 패키지 하나로, 스캐너는 GitHub Release의 바이너리로 받아요. 둘 다 같은 버전으로 나가요.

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

## 빌드하기

이 저장소에서 빌드해 쓸 수도 있어요.

```sh
mise install
mise run build
```

서버의 명령은 `node/dist/main.js`에, 화면은 `node/dist/client`에, 스캐너는 `.build/codemap/release/codemap`에 생겨요.

아래에서는 `pdd`와 `codemap`으로 적어요.

## 맵 보기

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

## 새 기능 요청하기

맵 화면의 **요청**에서 새 기능을 적어 보내면 서버가 구현부터 App Store 심사 제출까지 이어 가요. 앱 저장소에서 띄운 서버만 할 수 있어요. 서버를 띄운 컴퓨터에서만 요청을 받아요.

시작하기 전에 다음을 갖춰요.

- 앱의 `main`에 커밋이 하나 이상 있어야 해요. 커밋하지 않은 변경은 구현에 들어가지 않아요.
- `claude`에 로그인돼 있고 `pdd-swift` 플러그인의 마켓플레이스가 등록돼 있어야 해요. `pdd init`이 등록해요.
- 배포까지 하려면 앱 `README.md`의 배포 준비를 마쳐요.

| 단계 | 하는 일 | 걸리면 |
|---|---|---|
| 구현 | Claude가 `add-feature` 스킬로 코드와 테스트를 만들어요 | 사용자가 정해야 할 것이 있으면 묻고 멈춰요 |
| 검사 | 서버가 `mise run check`를 돌려요 | 구현으로 되돌려요 |
| 화면 확인 | 다른 Claude가 규칙마다 `UITests`를 쓰고, 서버가 `mise run qa`를 다시 돌려 화면을 남겨요 | 구현으로 되돌려요 |
| 승인 | 사람이 규칙마다 찍은 화면과 맵에서 바뀌는 것을 보고 정해요 | 고칠 것을 적어 구현으로 되돌려요 |
| 배포 | `main`에 넣고, `origin`이 있으면 푸시하고, `mise run deploy`를 돌려요 | 멈추고 까닭을 보여 줘요 |

- 요청은 한 번에 하나씩 돌아요.
- 검사나 화면 확인에서 두 번 넘게 되돌아오면 멈추고 사람에게 맡겨요.
- 승인을 기다리는 사이에 `main`이 바뀌면 배포하지 않고 합친 뒤 구현부터 다시 해요. 배포되는 것은 늘 확인한 커밋이에요.
- 요청, 로그(`log.txt`), 스크린샷, 작업용 워크트리는 앱 저장소의 `.pdd/requests/<id>/`에 있어요. git에는 올라가지 않아요.

0.0.4까지의 `pdd init`으로 만든 앱에는 `qa`, `structure`, `deploy` 태스크와 `UITests` 타깃이 없어요. `template/swift`의 `mise.toml.tmpl`, `Project.swift`, `UITests/`, `fastlane/`, `Gemfile`에서 옮겨 와요.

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

PR을 열거나 main에 푸시하면 GitHub Actions가 Linux 러너에서 같은 `mise run check`를 돌려요.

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

템플릿을 고치면 빈 폴더에서 `pdd init --template <이 저장소>/template/swift`로 깔아서 `mise run check`가 통과하는지 직접 봐요. 이 검사는 Xcode와 시뮬레이터가 필요해서 `mise run check`에 들어 있지 않아요.

### 플러그인

이 저장소의 하네스와 앱 저장소의 하네스는 자리가 달라요.

| 하네스 | 자리 | 담는 것 |
|---|---|---|
| 이 저장소에서 PDD를 만들 때 | `CLAUDE.md`, `.claude/` | 린트, 포매터, 테스트, mise 규칙과 편집 훅 |
| PDD로 앱을 만들 때 | `plugins/swift/` | PDD가 코드를 읽는 데 기대는 구조. 모듈, 뷰와 모델, 플래그, 테스트를 둘 자리와 기능을 더하는 순서 |

일반 코딩 습관은 플러그인에 넣지 않아요. 플러그인은 경로로 거는 규칙과 `CLAUDE.md`를 싣지 못해서 지침을 스킬로 두고, 세션이 열릴 때 훅이 그 스킬을 알려 줘요. 응답을 마칠 때마다 훅이 `mise run map`을 돌려 코드와 맵이 어긋나면 Claude에게 돌려줘요. 되먹인 뒤에도 어긋나면 막지 않고 사용자에게 알려요.

플러그인을 고치면 `claude plugin validate .`로 확인하고, 빈 폴더에서 `claude plugin marketplace add <이 저장소 경로> --scope project`와 `claude plugin install pdd-swift@pdd --scope project`로 깔아 봐요.

### 서버

서버는 맵 서버 하나예요. 루트 모듈 `AppModule` 아래에 기능은 `features`에 마이크로 피처로 나눠 두고, 바깥을 잇는 구현은 `infrastructure`에 둬요. `test/layers.spec.ts`가 이 모양과 피처 사이의 의존을 검사해요.

```
node/src/
├── main.ts                            pdd 명령의 진입점
├── cli/                               명령마다 파일 하나. 인자를 읽고 끝날 코드를 돌려줘요. init과 start는 서버 없이 돌아요
├── app.module.ts                      루트 모듈 (pdd serve)
├── commands/                          serve, check, openapi가 AppModule의 서비스를 불러서 하는 일
├── features/                          마이크로 피처. 피처마다 <이름>.module.ts, .controller.ts, .service.ts
│   ├── product-definition/            PUT /api/definition  사람이 적은 제품 정의를 받아 둬요
│   ├── code-structure/                PUT /api/structure   스캐너가 보낸 구조를 검사해 받아 둬요
│   ├── product-map/                   GET /api/map, /api/events  둘을 합쳐 맵을 계산해요
│   │   └── product-map-<역할>.ts        NestJS를 모르는 계산 (merge, validate, abstract, view)
│   ├── remote-flag/                   GET /api/flags       코드의 플래그를 FlagSource 포트로 원격에 물어요
│   ├── feature-request/               /api/requests       새 기능을 요청받아 AppWorkspace 포트로 구현, QA, 배포를 이어 가요
│   └── event-metric/                  GET /api/metrics     코드의 이벤트를 MetricSource 포트로 원격에 물어요
├── infrastructure/
│   ├── memory/                        저장소 포트를 메모리로 구현해요
│   ├── workspace/                     요청을 파일로 두고, 워크트리에서 Claude와 mise를 돌려요
│   └── remote/                        FlagSource, MetricSource의 구현을 환경 변수를 보고 골라요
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
| `GET /api/flags` | 코드에 있는 플래그의 원격 값을 읽어 내놓아요 |
| `GET /api/metrics` | 코드에 있는 이벤트의 지표를 읽어 내놓아요 |
| `GET /api/requests`, `POST /api/requests` | 기능 요청을 내놓고 새로 받아요 |
| `DELETE /api/requests/:id` | 하던 일을 멈추고 요청을 지워요 |
| `POST /api/requests/:id/approval` | QA를 마친 요청의 배포를 승인해요 |
| `POST /api/requests/:id/retry` | 멈춘 단계를 다시 해요 |
| `POST /api/requests/:id/revision` | 고칠 것을 적어 다시 구현하게 해요 |
| `GET /api/requests/:id/screenshots/:rule` | 규칙을 확인한 화면을 내놓아요 |
| `GET /api/requests/events` | 요청이 바뀔 때마다 열린 화면에 알려요 |

- 컨트롤러는 HTTP로 받아 서비스에 넘기고 돌려받은 것을 내놓기만 해요.
- 서비스는 바깥에 맡길 일을 `interfaces`의 포트로 불러요. 어느 구현을 끼울지는 `infrastructure`의 모듈이 정해요.
- 피처는 다른 피처의 모듈을 가져와 그 서비스를 주입받아 써요. `product-map`은 `product-definition`과 `code-structure`의 서비스로 맵을 계산해요.
- 기능은 어느 원격을 읽는지 몰라요. Firebase 응답을 플래그 값과 지표로 바꾸는 일은 `infrastructure/remote/firebase`가 맡고, 어느 구현을 끼울지는 `remote.module.ts`가 정해요. Firebase가 아닌 원격은 같은 꼴로 답하는 다리 서버를 직접 띄워 `PDD_FLAGS_URL`, `PDD_METRICS_URL`로 읽어요. 다리 서버가 답할 꼴은 `plugins/swift/skills/connect-remote/SKILL.md`에 있어요.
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
- `client/src`는 FSD를 따라요. 위층은 아래층만 가져오고, 조각은 `index.ts`로 내놓은 것만 가져와요. 어기면 `client/test/layers.spec.ts`가 실패해요.

| 층 | 담는 것 |
|---|---|
| `app` | 시작하는 자리와 전체에 거는 것. 서버에서 맵을 받고, 주소에 맞는 화면을 틀 안에 놓아요 |
| `pages` | 화면 한 장. 기능 목록과 맵이 있어요 |
| `widgets` | 사이드바, 맵 한 장, 고른 것의 정의, 기능의 구성요소 |
| `features` | 맵에서 고르기, 색 바꾸기, 기능 요청하기와 승인하기, 서버의 알림 따라가기 |
| `entities` | 맵과 기능 요청. 맵을 놓는 계산과 그리는 SVG |
| `shared` | 만든 API 코드, 화면의 말, 어디서나 쓰는 조각 |

## 내보내기

1. `node/package.json`의 `version`을 올려 `main`에 넣어요.
2. 그 커밋에 같은 버전의 태그를 달아 올려요.

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

태그가 올라오면 `.github/workflows/release.yml`이 npm 패키지와 스캐너를 만들고, 둘 다 되면 서버와 화면을 npm에, 스캐너를 GitHub Release에 올려요. 태그와 `version`이 다르면 올리지 않아요.
