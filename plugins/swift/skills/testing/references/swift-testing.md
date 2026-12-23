# Swift Testing

스위트는 `struct`예요. 모델이 `@MainActor`라서 스위트에도 `@MainActor`를 붙여요. 테스트마다 스위트를 새로 만들고 테스트끼리 함께 돌아요. 그래서 `UserDefaults.standard` 같은 전역 상태를 나눠 쓰지 않아요.

## 입력만 다른 경우

```swift
@Test(arguments: [("", false), ("바다", true)])
func `제목이 있어야 저장할 수 있어요`(title: String, canSave: Bool) {
  let model = EditorModel(library: FakePhotoLibrary())
  model.title = title
  #expect(model.canSave == canSave)
}
```

## 비동기와 실패

모델의 `async` 메서드는 그대로 `await`해요. `Task.sleep`으로 끝나기를 기다리지 않아요.

```swift
@Test
func `저장하지 못하면 다시 시도할 수 있어요`() async throws {
  let library = FakePhotoLibrary()
  library.saveError = CocoaError(.fileWriteOutOfSpace)
  let model = EditorModel(library: library)

  await model.save()

  let failure = try #require(model.failure)
  #expect(failure.canRetry)
}
```

- 뒤의 확인이 앞의 값에 기대면 `#require`로 꺼내요. 없으면 거기서 멈춰요.
- 던지는 함수는 `#expect(throws: PhotoError.tooLarge) { try … }`로 확인해요.
- 콜백이 불리는지는 `confirmation`으로 확인해요.
- 불러오는 중의 상태를 보려면 가짜가 `AsyncStream`에서 신호를 받을 때까지 답하지 않게 해요.
