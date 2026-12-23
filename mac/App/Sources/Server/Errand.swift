import Observation

/// 서버에 시킨 일이에요. 끝날 때까지 무엇을 하고 있는지 보여 주고, 서버가 받지 않으면 그 까닭을 남겨요.
@MainActor
@Observable
final class Errand<Kind: Equatable> {
  private(set) var running: Kind?
  private(set) var refusal: String?

  /// 끝까지 했으면 참이에요. 앞의 일이 끝나지 않았으면 시작하지 않아요.
  @discardableResult
  func run(_ kind: Kind, _ work: @MainActor () async throws -> Void) async -> Bool {
    guard running == nil else { return false }
    running = kind
    refusal = nil
    defer { running = nil }
    do {
      try await work()
      return true
    } catch {
      refusal = error.reason
      return false
    }
  }

  func dismissRefusal() {
    refusal = nil
  }
}
