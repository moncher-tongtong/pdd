import Observation
import PDDApi

typealias RequestPrd = Components.Schemas.RequestPrdDto

/// 요청 하나의 PRD를 받아 보여 주고, 고친 것을 보내요.
@MainActor
@Observable
final class PrdDesk {
  enum Job {
    case save
    case rewrite
  }

  let feed: Feed<RequestPrd>
  let errand: Errand<Job> = .init()
  @ObservationIgnored private let requestId: String
  @ObservationIgnored private let workspace: Workspace

  init(requestId: String, workspace: Workspace) {
    self.requestId = requestId
    self.workspace = workspace
    let client = workspace.server.client
    feed = Feed([.prd, .request, .team]) {
      try await client.getPrd(path: .init(id: requestId)).ok.body.json
    }
  }

  /// 고치고 있지 않으면 없어요. 다른 화면에 다녀와도 적던 것이 남아 있어요.
  var editing: PrdEditing? {
    get { workspace.requestDesk.edits[requestId] }
    set { workspace.requestDesk.edits[requestId] = newValue }
  }

  /// 더한 줄에서 꼭 적어야 하는 칸을 모두 적었는지예요.
  var isFilled: Bool {
    editing?.draft.isFilled == true
  }

  /// 고치는 사이에 바뀐 PRD예요. 바뀌지 않았으면 없어요.
  var newer: Prd? {
    guard let editing, let value = feed.value, value.version != editing.version else { return nil }
    return value.prd?.value1
  }

  func edit() {
    editing = feed.value.flatMap(PrdEditing.init)
  }

  func discard() {
    editing = nil
    errand.dismissRefusal()
  }

  /// 그사이 바뀐 PRD를 받아들이고 이어서 고쳐요.
  func catchUp() {
    guard let latest = feed.value.flatMap(PrdEditing.init) else { return }
    editing?.catchUp(with: latest)
    errand.dismissRefusal()
  }

  func save() async {
    guard let editing, isFilled else { return }
    let isSaved = await errand.run(.save) {
      let saved = try await workspace.server.client.putPrd(
        path: .init(id: requestId),
        body: .json(editing.draft.form(version: editing.version)),
      ).ok.body.json
      feed.replace(with: saved)
    }
    if isSaved {
      self.editing = nil
      workspace.toaster.show("PRD를 고쳤어요")
    }
  }

  func rewrite() async {
    await errand.run(.rewrite) {
      let started = try await workspace.server.client.postPrd(path: .init(id: requestId))
        .created.body.json
      feed.replace(with: started)
    }
  }
}
