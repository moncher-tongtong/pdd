---
name: structure
description: PDD로 만드는 Swift 앱에서 코드를 어느 모듈과 타깃에 둘지, 뷰와 모델을 어떻게 나눌지, 테스트를 어디에 쓸지 정할 때 써요. Swift 파일이나 Project.swift, Tuist 폴더를 만들거나 고치기 전에 읽어요.
---

# 코드 구조

PDD는 이 구조를 읽어 제품군, 제품, 기능을 나누고 화면과 처리를 찾아요. 구조가 어긋나면 맵이 틀려져요.

## 층은 셋이고 의존은 아래로만 가요

| 층 | 자리 | 담는 것 | 의존해도 되는 것 |
|---|---|---|---|
| App | `App/` | 기능을 한 화면에 조립하는 뷰와 모델, 구현을 만들어 모델에 넣는 코드 | 모든 기능, Core |
| 기능 | `Features/<이름>/` | 제품 맵의 기능 하나 | Core, `uses`에 적은 기능의 Interface |
| Core | `Core/` | 여러 기능이 함께 쓰고 제품을 모르는 도구 | 없음 |

선언하지 않은 모듈을 import하면 `mise run lint`가 실패해요.

## 기능 하나가 모듈 하나예요

- `product/map.json`의 기능 하나마다 `Features/` 바로 아래에 폴더 하나를 둬요. 제품이나 제품군으로 폴더를 묶지 않아요.
- 기능이 속한 제품은 폴더가 아니라 `Project.swift`의 `.feature(_:product:)`에 적어요. 제품과 제품군은 `Tuist/ProjectDescriptionHelpers`의 `FeatureProduct`, `ProductLine`이에요.
- 프로젝트 설정은 Xcode에서 고치지 않고 `Project.swift`를 고친 뒤 `mise run generate`를 돌려요. `*.xcodeproj`, `*.xcworkspace`는 생성물이에요.

| 폴더 | 담는 것 |
|---|---|
| `Interface` | 다른 기능이 쓰는 프로토콜과 값 타입. 구현, 뷰, 모델은 두지 않아요 |
| `Sources` | 뷰, 모델, 프로토콜의 구현 |
| `Testing` | Interface 프로토콜의 가짜 구현. 넣을 것이 없으면 `testing: false`로 타깃을 꺼요 |
| `Tests` | 이 기능의 테스트 |

## 기능이 다른 기능을 써야 할 때

1. 쓰려는 것을 그 기능의 `Interface`에 프로토콜이나 값 타입으로 꺼내요. 구현은 `Sources`에 남겨요.
2. `Project.swift`에서 쓰는 쪽 기능의 `uses`에 그 기능 이름을 적어요.
3. 구현은 App이 만들어 모델에 넣어요.

기능 둘의 상태를 함께 봐야 하는 판단은 어느 기능에도 두지 않고 App의 화면 모델에 둬요.

## 뷰 하나에 모델 하나예요

PDD는 뷰의 버튼과 변화가 부르는 모델 메서드를 처리로 읽어요.

- `View`마다 `@Observable` 모델 하나를 같은 폴더에 두고 뷰는 그 모델만 받아요. 이름과 선언 모양은 `ViewModelPairTests`가 검사해요.
- 상태가 없는 뷰에도 모델을 둬요. 뷰가 시키는 일은 모델의 메서드로만 나가요.
- UIKit을 감싸는 `UIViewRepresentable`에는 모델을 두지 않아요. 뷰 안에 중첩해 두고 값만 넘겨요.

| | 뷰 | 모델 |
|---|---|---|
| 상태 | 모델의 상태를 읽기만 해요 | `private(set)`으로 들고 자기 메서드 안에서만 바꿔요 |
| 입력 | 탭과 `scenePhase` 같은 환경 변화를 모델의 메서드 호출로 넘겨요 | 받은 입력으로 무엇을 할지 정해요 |
| 일 | 하지 않아요 | 판단, 저장, 통신, 플래그 확인, 로그를 맡아요 |

- 화면을 새로 만들면 사라져도 되는 값(포커스, 스크롤 위치, 애니메이션 진행)만 뷰의 `@State`에 둬요.
- 화면의 모델이 자식 뷰의 모델을 프로퍼티로 들고 뷰가 그것을 자식 뷰에 넘겨요.
- 모델이 쓰는 구현은 다른 기능의 Interface에 있는 프로토콜로 받아요. 그래야 테스트가 가짜를 넣을 수 있어요.

## 플래그와 이벤트

- 기능마다 `Core/Sources/Flag.swift`에 case를 두고, 뷰의 `if`나 모델의 메서드가 `Flag.이름`을 읽게 해요. PDD는 이 읽기를 보고 그 기능을 원격으로 끌 수 있는지 판단해요.
- 가설을 확인할 사용자 행동은 `Core/Sources/Event.swift`에 case로 두고 모델의 메서드에서 `events.log(Event.이름)`으로 남겨요. 모델은 `any EventLog`를 받아요.
- 원시 값은 원격 설정의 키이고 분석 도구의 이벤트 이름이에요. 이미 쓰는 값을 바꾸면 원격 값과 지난 지표가 끊겨요.
- `.hello`처럼 타입을 빼고 쓰면 PDD가 찾지 못해요.
- 원격 설정과 분석 도구는 `RemoteFlags`, `EventLog`를 따르는 App의 타입 뒤에 둬요. 잇는 방법은 `connect-remote` 스킬을 따라요.

## 테스트

- Swift Testing의 `@Test`로 써요. PDD는 `@Test`가 붙은 함수만 테스트로 읽어요.
- 모델 테스트는 그 기능의 `Tests`에 둬요. `Testing`의 가짜를 넣고 모델의 메서드를 부른 뒤 상태나 가짜에 남은 기록을 확인해요.
- 가짜는 그 프로토콜을 가진 기능의 `Testing`에 하나만 두고 다른 기능의 테스트도 그것을 써요.
- 앱을 직접 움직여 화면을 확인하는 XCUITest는 `UITests/Sources`에 둬요. 규칙의 `tests`에는 적지 않아요.
- 저장소 전체가 지킬 규칙은 `Tests/Sources`에서 `Repository`로 Swift 파일을 읽어 검사해요.
- 테스트가 `product/map.json`의 규칙을 검증하면 그 규칙의 `tests`에 `스위트/함수 이름`으로 적어요. 함수 이름을 바꾸면 여기도 함께 바꿔요. 없는 테스트를 적으면 `mise run map`이 실패해요.
