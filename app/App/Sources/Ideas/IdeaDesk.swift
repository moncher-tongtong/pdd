import Observation
import PDDApi

/// 연 아이디어에 무엇을 적고 있고 서버에 무엇을 시켰는지를 들고 있어요.
@MainActor
@Observable
final class IdeaDesk {
  typealias Action = Components.Schemas.IdeaAction
  typealias Opinion = Components.Schemas.OpinionDto

  struct Deed: Equatable {
    let id: Idea.ID
    let action: Action
    /// 빼거나 다시 넣는 의견이에요.
    var opinion: Int?
  }

  /// 아이디어마다 고치고 있는 글이에요. 다른 아이디어를 보고 와도 남아 있어요.
  var edits: [Idea.ID: Draft] = [:]
  /// 지울지 묻고 있는 아이디어예요.
  var removing: Idea.ID?
  let panel: SidePanel = .init()
  let errand: Errand<Deed> = .init()
  private var opinions: [Idea.ID: String] = [:]

  @ObservationIgnored private let server: Server
  @ObservationIgnored private let ideas: Feed<[Idea]>
  @ObservationIgnored private let toaster: Toaster

  init(server: Server, ideas: Feed<[Idea]>, toaster: Toaster) {
    self.server = server
    self.ideas = ideas
    self.toaster = toaster
  }

  /// 그 일을 서버가 받지 않은 까닭이에요. 다른 일을 시키면 사라져요.
  func refusal(of action: Action, on id: Idea.ID) -> String? {
    errand.latest?.id == id && errand.latest?.action == action ? errand.refusal : nil
  }

  /// 적고 있는 의견이에요. 다른 아이디어를 보고 와도 남아 있어요.
  func opinion(on id: Idea.ID) -> String {
    opinions[id] ?? ""
  }

  func write(_ opinion: String, on id: Idea.ID) {
    opinions[id] = opinion
  }

  /// 의견을 더했으면 참이에요.
  func opine(on id: Idea.ID) async -> Bool {
    let form = Components.Schemas.OpinionFormDto(text: opinion(on: id))
    let isAdded = await change(Deed(id: id, action: .opine)) {
      try await $0.postOpinion(path: .init(id: id), body: .json(form)).created.body.json
    }
    if isAdded {
      opinions[id] = nil
    }
    return isAdded
  }

  /// 넣은 의견은 빼고, 뺀 의견은 다시 넣어요.
  func toggle(_ opinion: Opinion, on id: Idea.ID) async {
    await change(Deed(id: id, action: .choose, opinion: opinion.id)) { client in
      opinion.dropped
        ? try await client.putOpinion(path: .init(id: id, opinion: opinion.id)).ok.body.json
        : try await client.deleteOpinion(path: .init(id: id, opinion: opinion.id)).ok.body.json
    }
  }

  func summarize(_ id: Idea.ID) async {
    await change(Deed(id: id, action: .summarize)) {
      try await $0.postSummary(path: .init(id: id)).ok.body.json
    }
  }

  func join(_ id: Idea.ID) async {
    await change(Deed(id: id, action: .join)) {
      try await $0.putParticipant(path: .init(id: id)).ok.body.json
    }
  }

  func leave(_ id: Idea.ID) async {
    await change(Deed(id: id, action: .leave)) {
      try await $0.deleteParticipant(path: .init(id: id)).ok.body.json
    }
  }

  func confirm(_ idea: Idea) async {
    let isConfirmed = await change(Deed(id: idea.id, action: .confirm)) {
      try await $0.postConfirmation(path: .init(id: idea.id)).created.body.json
    }
    if isConfirmed {
      toaster.show("컨펌했어요", detail: idea.label, at: Spot(page: .requests, item: idea.id))
    }
  }

  /// 고치던 글을 저장해요. 저장하지 못하면 적던 글이 남아요.
  func saveEdit(of id: Idea.ID) async {
    guard let draft = edits[id] else { return }
    let form = Components.Schemas.IdeaEditDto(
      label: draft.label,
      body: draft.body,
      figma: draft.figma,
    )
    let isSaved = await change(Deed(id: id, action: .edit)) {
      try await $0.putIdea(path: .init(id: id), body: .json(form)).ok.body.json
    }
    if isSaved {
      edits[id] = nil
    }
  }

  /// 지우는 동안 다른 곳으로 갔으면 그대로 두고, 아직 보고 있으면 목록으로 돌아가요.
  func remove(_ idea: Idea, from workspace: Workspace) async {
    await errand.run(Deed(id: idea.id, action: .remove)) {
      _ = try await server.client.deleteIdea(path: .init(id: idea.id)).noContent
      if workspace.trail.current == Spot(page: .ideas, item: idea.id) {
        workspace.go(to: .ideas)
      }
      ideas.replace(with: (ideas.value ?? []).filter { $0.id != idea.id })
      toaster.show("아이디어를 지웠어요", detail: idea.label)
    }
  }

  /// 서버가 돌려준 아이디어로 목록의 것을 바꿔요. 바꿨으면 참이에요.
  @discardableResult
  private func change(_ deed: Deed, _ ask: (Client) async throws -> Idea) async -> Bool {
    await errand.run(deed) {
      let changed = try await ask(server.client)
      ideas.replace(with: (ideas.value ?? []).map { $0.id == changed.id ? changed : $0 })
    }
  }
}
