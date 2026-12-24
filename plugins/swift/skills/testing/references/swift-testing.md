# Swift Testing

스위트는 `struct`예요. 모델이 `@MainActor`라서 스위트에도 `@MainActor`를 붙여요. 테스트마다 스위트를 새로 만들고 테스트끼리 함께 돌아요. 그래서 `UserDefaults.standard` 같은 전역 상태를 나눠 쓰지 않아요.

## 입력만 다른 경우

```swift
@Test(arguments: ["", "  "])
func `제목이 비었으면 저장할 수 없어요`(title: String) async throws {
  let screen = Screen(EditorView(model: EditorModel(library: FakePhotoLibrary())))
  try await screen.type(title, into: "제목")
  try await screen.disables("저장")
}
```

## 비동기와 실패

`Screen`의 `shows`와 `hides`가 화면이 바뀔 때까지 기다려요. `Task.sleep`으로 기다리지 않아요.

```swift
@Test
func `저장하지 못하면 까닭이 보이고 다시 시도할 수 있어요`() async throws {
  let library = FakePhotoLibrary()
  library.saveError = CocoaError(.fileWriteOutOfSpace)
  let screen = Screen(EditorView(model: EditorModel(library: library)))

  try await screen.press("저장")
  try await screen.shows("저장 공간이 모자라요")

  library.saveError = nil
  try await screen.press("다시 시도")
  try await screen.shows("저장했어요")
}
```

- 뒤의 확인이 앞의 값에 기대면 `#require`로 꺼내요. 없으면 거기서 멈춰요.
- 던지는 함수는 `#expect(throws: PhotoError.tooLarge) { try … }`로 확인해요.
- 콜백이 불리는지는 `confirmation`으로 확인해요.
- 불러오는 중의 상태를 보려면 가짜가 `AsyncStream`에서 신호를 받을 때까지 답하지 않게 해요.
