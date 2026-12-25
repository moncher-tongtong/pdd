import Observation

/// 한 화면의 줄마다 시킨 일이에요. 앞서 시킨 것이 끝난 뒤에 다음 것을 하고, 서버가 받지 않은 까닭은 그 줄에만 남겨요.
@MainActor
@Observable
final class RowErrands<Row: Hashable> {
  private(set) var refusals: [Row: String] = [:]
  private var running: [Row] = []

  @ObservationIgnored private var last: Task<Void, Never>?

  var isBusy: Bool {
    !running.isEmpty
  }

  func isRunning(_ row: Row) -> Bool {
    running.contains(row)
  }

  func refuse(_ row: Row, because error: any Error) {
    refusals[row] = error.reason
  }

  func dismissRefusal(_ row: Row) {
    refusals[row] = nil
  }

  func dismissRefusals() {
    refusals = [:]
  }

  /// 끝까지 했으면 참이에요.
  @discardableResult
  func run(_ row: Row, _ work: @escaping @MainActor () async throws -> Void) async -> Bool {
    let before = last
    running.append(row)
    let errand = Task { () -> Bool in
      await before?.value
      defer { running.remove(at: 0) }
      refusals[row] = nil
      do {
        try await work()
        return true
      } catch {
        refuse(row, because: error)
        return false
      }
    }
    last = Task { _ = await errand.value }
    return await errand.value
  }

  /// 그 줄에 앞서 시킨 것이 끝나지 않았으면 하지 않아요. 새로 더하는 일을 두 번 눌러도 같은 것이 둘 생기지 않아요.
  @discardableResult
  func runOnce(_ row: Row, _ work: @escaping @MainActor () async throws -> Void) async -> Bool {
    guard !isRunning(row) else { return false }
    return await run(row, work)
  }
}
