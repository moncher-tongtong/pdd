# 기능이 다른 기능을 써야 할 때

1. 쓰려는 것을 그 기능의 `Interface`에 프로토콜이나 값 타입으로 꺼내요. 구현은 `Sources`에 남겨요.
2. `Tuist/ProjectDescriptionHelpers/Uses.swift`의 `uses`에 쓰는 쪽과 쓰이는 쪽의 이름을 적어요.
3. 구현은 App이 만들어 모델에 넣어요.

기능 둘의 상태를 함께 봐야 하는 판단은 어느 기능에도 두지 않고 App의 화면 모델에 둬요.

## 두 기능이 같은 것을 똑같이 보여 줄 때

목록의 줄처럼 같은 값을 같은 모양으로 보여 주면 베끼지 않고, 그 값을 먼저 보여 준 기능의 `Interface`에 하나만 둬요. 뷰 타입이 아니라 값의 확장으로 둬서 모델이 필요 없어요.

```swift
extension Book {
  /// 책을 보여 주는 목록마다 똑같은 제목과 글쓴이예요.
  public var heading: some View {
    VStack(alignment: .leading) {
      Text(title).font(.headline)
      Text(author).foregroundStyle(.secondary)
    }
  }
}
```

버튼은 하는 일이 기능마다 달라서 각 기능의 뷰에 둬요.
