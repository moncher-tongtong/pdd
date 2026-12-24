import Album
import Foundation
import Share

/// 두 기능을 이어요. 화면에 놓지 않아서 안 쓰는 코드로 잡히지 않게 `@objc`로 둬요.
@MainActor
final class SharingStarter: NSObject {
  @objc
  func start() throws {
    _ = try Sharing(album: MemoryAlbum()).share("바다")
  }
}
