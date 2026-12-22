---
name: add-feature
description: 제품 맵에 새 기능을 더할 때 써요. 기능 모듈, 뷰와 모델, 테스트, product/map.json의 설명을 한 번에 맞춰요. "기능 추가해 줘", "새 기능 만들어 줘" 같은 요청에 써요.
---

# 기능 더하기

기능은 사용자가 할 수 있게 된 일 하나와 그 일이 가치 있다는 가설이에요. 다음 두 문장을 쓸 수 없으면 기능이 아니라 다른 기능의 구성요소예요. 그때는 모듈을 만들지 않고 그 기능 안에 넣어요.

- 할 수 있게 된 일: "사용자가 무엇을 할 수 있어요."
- 가설: "그래서 사용자가 어떻게 할 거예요."

두 문장과 기능이 속할 제품은 사용자가 정해요. 요청에 없으면 지어내지 않고 물어요.

## 순서

1. `product/map.json`의 `features`에 기능을 적어요. `product`는 이미 있는 제품의 `id`예요. 새 제품이나 제품군이면 `products`, `lines`에도 적고 `Tuist/ProjectDescriptionHelpers`의 `FeatureProduct`, `ProductLine`에 같은 이름의 case를 더해요.
2. `Project.swift`의 `modules`에 `.feature("<이름>", product: .<제품>)`을 더해요. 다른 기능을 쓰면 `uses`에 적고, 가짜 구현이 없으면 `testing: false`를 줘요.
3. `Features/<이름>/` 아래에 `Interface`, `Sources`, `Tests`를 만들어요. 가짜 구현이 있으면 `Testing`도 만들어요. 무엇을 어디에 둘지는 `structure` 스킬을 따라요.
4. 뷰와 모델을 `Sources`에 짝으로 만들어요. 모양은 `structure` 스킬을 따라요.
5. 기능을 원격으로 거둘 수 있게 `Core/Sources/Flag.swift`에 case를 더하고, 화면이 그 플래그를 보고 기능을 보여 줄지 정하게 해요. 가설을 확인할 행동이 있으면 `Core/Sources/Event.swift`에 case를 더하고 모델이 남기게 해요. 이벤트 이름은 사용자에게 물어요.
6. App이 구현을 만들어 화면의 모델에 넣고 화면에 뷰를 놓아요.
7. `mise run generate`로 워크스페이스를 다시 만들어요.
8. 규칙마다 모델을 부르는 테스트를 `Tests`에 써요. Swift Testing의 `@Test`로 써요.
9. `mise run map`을 돌려요. 설명이 없다고 나오는 `code`마다 `product/map.json`의 `nodes`에 설명을 적어요. 규칙은 `rules`에 제품의 말로 한 문장씩 적고 `tests`에 그 규칙을 확인하는 테스트를 `스위트/함수 이름`으로 적어요.
10. `mise run map`이 통과할 때까지 9번을 되풀이해요.

## 맵에 적지 않는 것

노드 사이의 링크와 노드의 종류는 스캐너가 코드에서 읽어요. `links`에는 이미 코드에 있는 링크에 붙일 말(`label`, `when`)만 적어요. 코드에 없는 노드나 링크를 적으면 `mise run map`이 실패해요.
