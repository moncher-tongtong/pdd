import PDDApi
import Synchronization
@testable import PDD

/// 서버 대신 정해 둔 맵을 내놓아요. `change`로 새 맵을 보내고 `cut`으로 끊어요.
final class FakeMap: MapSource {
  private let stored: Mutex<ProductMap>
  private let stream: AsyncThrowingStream<Void, any Error>
  private let continuation: AsyncThrowingStream<Void, any Error>.Continuation

  init(_ map: ProductMap) {
    stored = Mutex(map)
    (stream, continuation) = AsyncThrowingStream.makeStream()
    continuation.yield()
  }

  func change(to map: ProductMap) {
    stored.withLock { $0 = map }
    continuation.yield()
  }

  func cut(with error: any Error) {
    continuation.finish(throwing: error)
  }

  func charted() async throws -> Charted {
    Charted(problems: [], map: .init(value1: stored.withLock { $0 }))
  }

  func changes() -> AsyncThrowingStream<Void, any Error> {
    stream
  }
}
