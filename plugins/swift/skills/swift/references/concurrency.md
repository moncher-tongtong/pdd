# 동시성

이 앱은 Swift 6 언어 모드이고 기본 격리가 `nonisolated`예요. 모델은 `@MainActor`를 직접 붙여요.

## `await` 뒤에는 상태가 바뀌어 있을 수 있어요

- `await` 앞에서 확인한 조건은 뒤에서 다시 확인해요. 기다리는 동안 사용자가 다른 버튼을 누를 수 있어요.
- 같은 일을 다시 시작할 수 있으면 앞의 `Task`를 취소해요. 늦게 온 옛 결과가 새 결과를 덮지 않게 해요.

```swift
func search(_ text: String) {
  searching?.cancel()
  searching = Task {
    do {
      let found = try await library.photos(matching: text)
      try Task.checkCancellation()
      results = found
    } catch {
      if !Task.isCancelled { failure = .search }
    }
  }
}
```

- 취소는 실패가 아니에요. `URLSession`은 `CancellationError`가 아니라 `URLError`를 던지니 에러의 타입 대신 `Task.isCancelled`로 갈라요.

## 일의 수명을 정해요

- 화면이 떠 있는 동안만 필요한 일은 뷰의 `.task`에서 모델의 `async` 메서드를 불러요. 뷰가 사라지면 함께 취소돼요.
- 모델이 `Task`를 직접 만들면 멈출 수 있게 프로퍼티로 들고 있어요.
- 끝나지 않는 `for await`와 오래 사는 콜백에서는 `[weak self]`로 잡아요. 메서드를 그대로 넘겨도(`onChange: handle`) `self`를 강하게 잡아요.

## 메인 액터에서 오래 걸리는 일을 하지 않아요

이미지 처리나 큰 파일 읽기는 `@concurrent` 함수나 액터로 빼고, 결과만 모델의 상태에 넣어요.

## 오류를 끄지 않고 원인을 고쳐요

- 액터를 넘는 값은 `Sendable`인 값 타입으로 만들어요. 공유하며 바뀌는 상태는 액터에 넣어요.
- `@unchecked Sendable`은 잠금으로 상태를 실제로 지키는 타입에만 붙여요. 컴파일러가 더는 봐 주지 않아요.
- 콜백 API는 `withCheckedThrowingContinuation`으로 감싸고, 모든 길에서 정확히 한 번 `resume`해요.
- 시스템이 부르는 델리게이트와 콜백은 어느 스레드에서 올지 문서로 확인해요. 모르면 `Task { @MainActor in }`으로 옮겨요.
