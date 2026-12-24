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
  /// 지금 보여 주는 것이 몇 번째로 물은 답인지예요.
  @ObservationIgnored private var answered = 0

  init(_ topics: Set<Topic>, fetch: @escaping @Sendable () async throws -> Value) {
    self.topics = topics
    self.fetch = fetch
  }

  func follow(_ live: ProjectLive) async {
    for await _ in live.changes(of: topics) {
      await refresh()
    }
  }

  /// 끝나면 부른 때나 그 뒤의 것을 보여 줘요. 받는 동안 또 불러도 기다리지 않고 자기 답을 받아요.
  func refresh() async {
    asked += 1
    let ticket = asked
    do {
      let received = try await fetch()
      // 나중에 물은 답이 먼저 왔거나 기다리는 동안 고쳤으면 옛 답이라 버려요.
      guard ticket > answered else { return }
      answered = ticket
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
    answered = asked
    self.value = value
  }
}
