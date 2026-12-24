import Foundation
import Observation
import PDDApi

/// 지금의 프로젝트에서 결정할 일의 목록과, 내가 보낸 결정이 어디까지 갔는지를 들고 있어요.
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

  private struct Source: Equatable {
    let workspace: String
    let project: String
  }

  private(set) var sending: Sending?
  /// 마지막으로 보낸 결정을 서버가 받지 않은 까닭이에요.
  private(set) var refusal: Refusal?

  @ObservationIgnored private let server: Server
  @ObservationIgnored private var source: Source
  private var feed: Feed<[Decision]>

  init(server: Server, workspace: String, project: String) {
    self.server = server
    source = Source(workspace: workspace, project: project)
    feed = Self.feed(from: source, on: server)
  }

  var project: String {
    source.project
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

  /// 다른 프로젝트로 바꾸면 그 프로젝트의 것을 처음부터 받아요.
  func follow(_ live: ProjectLive, in workspace: String) async {
    let source = Source(workspace: workspace, project: live.project)
    if source != self.source {
      self.source = source
      feed = Self.feed(from: source, on: server)
    }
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
        server.client(of: source.project).postVote(path: .init(id: id), body: .json(form))
          .created.body.json
      )
      feed.replace(with: (decisions ?? []).map { $0.id == id ? decided : $0 })
    } catch {
      refusal = Refusal(id: id, reason: error.reason)
    }
    sending = nil
  }

  /// 모아 받은 결정에는 PRD가 없어서, 읽고 정할 것은 하나씩 다시 받아요.
  private static func feed(from source: Source, on server: Server) -> Feed<[Decision]> {
    let client = server.client(of: source.project)
    return Feed([.task, .request, .chat, .prd, .team]) {
      let received = try await server.tasks(of: source.project, in: source.workspace)
      var tasks = try JSONDecoder().decode([Components.Schemas.TaskDto].self, from: received)
      for index in tasks.indices where tasks[index].state.value1 == .waiting {
        tasks[index] = try await client.getTask(path: .init(id: tasks[index].id)).ok.body.json
      }
      return tasks.map(Decision.init)
    }
  }
}
