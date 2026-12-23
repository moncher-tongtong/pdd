import Foundation
import Observation
import PDDApi

/// 결정할 일의 목록과, 내가 보낸 결정이 어디까지 갔는지를 들고 있어요.
@MainActor
@Observable
final class DecisionQueue {
  struct Sending: Equatable {
    let id: Decision.ID
    let ballot: Ballot
  }

  struct Refusal: Equatable {
    let id: Decision.ID
    let reason: String
  }

  private(set) var sending: Sending?
  /// 마지막으로 보낸 결정을 서버가 받지 않은 까닭이에요.
  private(set) var refusal: Refusal?

  @ObservationIgnored private let server: Server
  private let feed: Feed<[Decision]>

  init(server: Server) {
    self.server = server
    feed = Feed([.task, .request, .chat, .prd, .team]) {
      try await server.client.getTasks().ok.body.json.map(Decision.init)
    }
  }

  /// 아직 한 번도 받지 못했으면 없어요.
  var decisions: [Decision]? {
    feed.value
  }

  /// 목록을 받지 못하고 있는 까닭이에요.
  var problem: String? {
    feed.problem
  }

  var mineCount: Int {
    decisions?.count(where: \.mine) ?? 0
  }

  func decision(_ id: Decision.ID) -> Decision? {
    decisions?.first { $0.id == id }
  }

  func follow(_ live: Live) async {
    await feed.follow(live)
  }

  func refresh() async {
    await feed.refresh()
  }

  func send(_ ballot: Ballot, to id: Decision.ID) async {
    let form: Components.Schemas.VoteFormDto =
      switch ballot {
      case .approve: .init(approve: true)
      case .answer(let answer): .init(approve: true, note: answer)
      case .giveBack(let reason): .init(approve: false, note: reason)
      }
    sending = Sending(id: id, ballot: ballot)
    refusal = nil
    do {
      let decided = try await Decision(
        server.client.postVote(path: .init(id: id), body: .json(form)).created.body.json
      )
      feed.replace(with: (decisions ?? []).map { $0.id == id ? decided : $0 })
    } catch {
      refusal = Refusal(id: id, reason: error.reason)
    }
    sending = nil
  }
}
