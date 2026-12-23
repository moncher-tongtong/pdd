import Foundation
import PDDApi
import Synchronization
@testable import PDD

/// 서버 대신 정해 둔 결정을 내놓아요.
final class FakeDecisions: DecisionSource {
  private let stored: Mutex<[Decision]>
  private let failure: Mutex<any Error?> = .init(nil)
  /// 목록을 내놓기 전에 할 일이에요. 받는 사이에 일어나는 일을 흉내 내요.
  private let beforeReply: Mutex<(@Sendable () async -> Void)?> = .init(nil)

  init(_ decisions: [Decision]) {
    stored = Mutex(decisions)
  }

  func replace(with decisions: [Decision]) {
    stored.withLock { $0 = decisions }
  }

  func fail(with error: any Error?) {
    failure.withLock { $0 = error }
  }

  func whileFetching(_ action: @escaping @Sendable () async -> Void) {
    beforeReply.withLock { $0 = action }
  }

  func decisions() async throws -> [Decision] {
    if let error = failure.withLock({ $0 }) {
      throw error
    }
    let decisions = stored.withLock { $0 }
    await beforeReply.withLock { $0 }?()
    return decisions
  }

  func send(_ ballot: Ballot, to id: Decision.ID) async throws -> Decision {
    if let error = failure.withLock({ $0 }) {
      throw error
    }
    let state: Decision.State = if case .giveBack = ballot { .returned } else { .approved }
    return .fixture(id: id, state: state)
  }
}
