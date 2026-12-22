이 앱은 PDD로 만들어요. `product/map.json`이 제품 정의이고, PDD는 코드 구조를 읽어 제품군, 제품, 기능을 나눠요.

- Swift 코드를 쓰거나 옮기기 전에 `pdd-swift:structure` 스킬을 읽어요.
- 기능을 더할 때는 `pdd-swift:add-feature` 스킬을 따라요.
- 작업을 마치면 `mise run check`를 돌려요. 응답을 마칠 때마다 훅이 `mise run map`으로 코드와 맵을 맞춰 봐요.
