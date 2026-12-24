# 기능이 다른 기능을 써야 할 때

1. 쓰려는 것을 그 기능의 `Interface`에 프로토콜이나 값 타입으로 꺼내요. 구현은 `Sources`에 남겨요.
2. `Tuist/ProjectDescriptionHelpers/Uses.swift`의 `uses`에 쓰는 쪽과 쓰이는 쪽의 이름을 적어요.
3. 구현은 App이 만들어 모델에 넣어요.

기능 둘의 상태를 함께 봐야 하는 판단은 어느 기능에도 두지 않고 App의 화면 모델에 둬요.
