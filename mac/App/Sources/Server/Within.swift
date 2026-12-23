import Foundation

/// 정해 둔 만큼만 기다려요. 잠든 컴퓨터는 답도 오류도 돌려주지 않아서 오래 기다리면 무슨 일인지 알 수 없어요.
func within<Answer: Sendable>(
  _ limit: Duration,
  _ ask: @escaping @Sendable () async throws -> Answer,
) async throws -> Answer {
  try await withThrowingTaskGroup(of: Answer.self) { group in
    group.addTask(operation: ask)
    group.addTask {
      try await Task.sleep(for: limit)
      throw URLError(.timedOut)
    }
    defer { group.cancelAll() }
    for try await answer in group {
      return answer
    }
    throw CancellationError()
  }
}
