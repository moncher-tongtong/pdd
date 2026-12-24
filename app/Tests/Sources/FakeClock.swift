/// 저절로 가지 않는 시계예요. 기다리는 쪽은 테스트가 `skip`을 부를 때까지 멈춰 있어요.
final class FakeClock: Clock {
  private struct Wait {
    let duration: Duration
    let end: AsyncStream<Void>.Continuation
  }

  let now: ContinuousClock.Instant = .now
  let minimumResolution: Duration = .zero
  private let waits: AsyncStream<Wait>
  private let waiting: AsyncStream<Wait>.Continuation

  init() {
    (waits, waiting) = AsyncStream.makeStream()
  }

  // swiftlint:disable:next thread_blocking_wait - `Clock`이 정한 이름이고, 태스크만 멈춰요.
  func sleep(until deadline: ContinuousClock.Instant, tolerance _: Duration?) async throws {
    let (ended, end) = AsyncStream<Void>.makeStream()
    waiting.yield(Wait(duration: now.duration(to: deadline), end: end))
    for await _ in ended {}
    try Task.checkCancellation()
  }

  /// 누가 기다리기 시작하면 바로 끝내고, 얼마나 기다리려고 했는지 돌려줘요.
  @discardableResult
  func skip() async -> Duration? {
    for await wait in waits {
      wait.end.finish()
      return wait.duration
    }
    return nil
  }
}
