import Observation

/// 서버에서 마지막으로 받은 것이에요. 서버가 바뀌었다고 알릴 때마다 다시 받아요.
@MainActor
@Observable
final class Feed<Value: Equatable & Sendable> {
  /// 아직 한 번도 받지 못했으면 없어요.
  private(set) var value: Value?
  /// 받지 못하고 있는 까닭이에요. 앞서 받은 것은 그대로 둬요.
  private(set) var problem: String?

  @ObservationIgnored private let topics: Set<Topic>
  @ObservationIgnored private let fetch: @Sendable () async throws -> Value
  @ObservationIgnored private var asked = 0

  init(_ topics: Set<Topic>, fetch: @escaping @Sendable () async throws -> Value) {
    self.topics = topics
    self.fetch = fetch
  }

  func follow(_ live: Live) async {
    for await _ in live.changes(of: topics) {
      await refresh()
    }
  }

  func refresh() async {
    asked += 1
    let ticket = asked
    do {
      let received = try await fetch()
      // 기다리는 동안 다시 물었거나 고쳤으면 그 전의 답이라 버려요.
      guard ticket == asked else { return }
      if value != received {
        value = received
      }
      problem = nil
    } catch {
      if ticket == asked, !Task.isCancelled {
        problem = error.reason
      }
    }
  }

  /// 고친 뒤에 서버가 돌려준 것을 바로 보여 줘요.
  func replace(with value: Value) {
    asked += 1
    self.value = value
  }
}
