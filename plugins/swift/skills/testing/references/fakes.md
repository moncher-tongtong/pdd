# 가짜

## 서버의 가짜

`import ApiTesting`이면 서버의 태그마다 `Fake<태그>Api`가 있어요. 만들지 않고 테스트가 부를 함수의 답만 정해요.

```swift
let api = FakeHelloApi()
api.onSayHello = { throw ApiError(status: 409, message: "오늘은 그만 인사해요.") }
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
- `Core`에는 `Testing` 타깃이 없어요. `EventLog`, `RemoteFlags`의 가짜는 쓰는 테스트 파일에 `private`로 둬요.
