# 가짜

## 서버의 가짜

`import ApiTesting`이면 서버의 태그마다 `Fake<태그>Api`가 있어요. 만들지 않고 테스트가 부를 함수의 답만 정해요.

```swift
let api = FakeNotesApi()
api.onDeleteNote = { id in
  let left = notes.filter { $0.id != id }
  api.onListNotes = { Notes(notes: left) }
}
```

- 받은 `id`를 버리지 않아요. 목록에 둘 이상 두고 첫째가 아닌 것을 눌러야 다른 것을 지우는 잘못이 드러나요.

- 서버가 바뀔 때마다 보내 주는 답은 흐름을 하나 만들어 테스트가 원하는 때에 보내요.

```swift
let (messages, server) = AsyncThrowingStream<[Message], any Error>.makeStream()
api.onWatchMessages = { messages }
server.yield([Message(id: 1, text: "거기 있어요?")])
```

## 직접 만드는 가짜

```swift
public import PhotoLibraryInterface

/// 메모리에만 사진을 두는 사진 보관함이에요.
@MainActor
public final class FakePhotoLibrary: PhotoLibrary {
  public var saveError: any Error?
  public private(set) var photos: [Photo] = []

  public init() {}

  public func save(_ photo: Photo) async throws {
    if let saveError {
      throw saveError
    }
    photos.append(photo)
  }
}
```

- 진짜처럼 상태를 갖고 움직이게 만들어요. 저장하면 남고, 지우면 없어져요. 부른 횟수를 세는 변수는 두지 않아요.
- 아무것도 정하지 않으면 성공하게 해요. 실패는 그것을 확인하는 테스트가 넣어요.
- 테스트가 쓰지 않는 메서드도 진짜와 같은 뜻으로 움직이게 해요. `fatalError()`로 채우지 않아요.
- `Core`에는 `Testing` 타깃이 없어요. `EventLog`의 가짜는 `Tests/Sources`의 `RecordedEvents`이고, `RemoteFlags`의 가짜도 만들면 그 옆에 둬요.
