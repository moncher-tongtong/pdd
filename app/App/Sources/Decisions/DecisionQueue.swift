import Observation
import OpenAPIRuntime
import PDDApi

/// 워크스페이스에서 결정할 일의 목록과 그 가운데 열어 본 것, 내가 보낸 결정이 어디까지 갔는지를 들고 있어요.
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

  private static let topics: Set<Topic> = [.task, .request, .chat, .prd, .team]

  private(set) var sending: Sending?
  /// 마지막으로 보낸 결정을 서버가 받지 않은 까닭이에요.
  private(set) var refusal: Refusal?
  private(set) var list: Feed<GatheredDecisions>

  @ObservationIgnored private let server: Server
  @ObservationIgnored private var opened: [Decision.ID: Feed<Decision?>] = [:]

  init(server: Server, workspace: String) {
    self.server = server
    list = Self.list(of: workspace, on: server)
  }

  /// 다른 워크스페이스의 목록을 처음부터 받아요.
  func move(to workspace: String) {
    list = Self.list(of: workspace, on: server)
  }

  /// 더 볼 수 없는 프로젝트의 결정을 잊어요. 서버는 이런 결정을 물으면 지워졌다고 하지 않고 받지 않아서, 앞서 받은 것이 저절로 사라지지 않아요.
  func forget(_ projects: Set<String>) {
    opened = opened.filter { !projects.contains($0.key.project) }
    list.revise { $0.without(projects) }
  }

  /// 열어 본 결정이에요. 목록에는 PRD가 없어서 하나씩 따로 받고, 지워졌으면 비어 있어요. 거둔 결정을 물으면 서버가 새로 올라온 것을 줄 수 있어요.
  func feed(of id: Decision.ID) -> Feed<Decision?> {
    if let feed = opened[id] {
      return feed
    }
    let client = server.client(of: id.project)
    let feed = Feed<Decision?>(Self.topics) {
      do {
        return try await Decision(
          client.getTask(path: .init(id: id.id)).ok.body.json,
          in: id.project,
        )
      } catch let error as ClientError
        where (error.underlyingError as? ServerRefusal)?.isMissing == true
      {
        return nil
      }
    }
    opened[id] = feed
    return feed
  }

  /// 아직 열어 보지 못했으면 목록에 있는 것이에요.
  func decision(_ id: Decision.ID) -> Decision? {
    feed(of: id).value ?? list.value.flatMap { list in
      (list.mine + list.others + list.closed).first { $0.id == id }
    }
  }

  /// 서버가 거두고 새로 올린 것을 앞서 받았으면 새로 올라온 결정이에요.
  func latest(_ id: Decision.ID) -> Decision.ID {
    guard let next = opened[id]?.value??.id, next != id else { return id }
    return latest(next)
  }

  /// 보낸 것이 목록에서 옮겨 간 뒤에 돌아와요.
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
      let decided = try await server.client(of: id.project)
        .postVote(path: .init(id: id.id), body: .json(form)).created.body.json
      feed(of: id).replace(with: Decision(decided, in: id.project))
      await list.refresh()
    } catch {
      refusal = Refusal(id: id, reason: error.reason)
    }
    sending = nil
  }

  private static func list(of workspace: String, on server: Server) -> Feed<GatheredDecisions> {
    Feed(topics.union([.directory])) { try await server.decisions(in: workspace) }
  }
}
