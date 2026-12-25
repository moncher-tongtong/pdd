import Observation
import PDDApi

typealias RequestPrd = Components.Schemas.RequestPrdDto
/// 요청 하나에서 사람이 정하기를 기다리는 결정이에요.
typealias WaitingDecision = Components.Schemas.TaskDto
/// 한 사람이 요청 하나에서 결정한 것이에요.
typealias RequestRecord = Components.Schemas.RequestRecordDto

/// 요청 하나의 PRD를 받아 보여 주고, 고친 것을 보내요.
@MainActor
@Observable
final class PrdDesk {
  enum Job {
    case save
    case rewrite
  }

  let feed: Feed<RequestPrd>
  let decisions: Feed<[WaitingDecision]>
  let records: Feed<[RequestRecord]>
  let errand: Errand<Job> = .init()
  /// 고치고 있지 않으면 없어요. 다른 화면에 다녀와도 적던 것이 남아 있어요.
  var editing: PrdEditing?
  @ObservationIgnored private let id: Request.ID
  @ObservationIgnored private let client: Client
  @ObservationIgnored private let toaster: Toaster

  init(id: Request.ID, client: Client, toaster: Toaster) {
    self.id = id
    self.client = client
    self.toaster = toaster
    feed = Feed([.prd, .request, .team]) {
      try await client.getPrd(path: .init(id: id)).ok.body.json
    }
    decisions = Feed([.task, .request, .chat, .prd, .team]) {
      try await client.getTasks(query: .init(requestId: id)).ok.body.json
    }
    records = Feed([.idea, .task, .release, .request, .team]) {
      try await client.getRecords(path: .init(id: id)).ok.body.json
    }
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

  /// 이미 고치고 있으면 적던 것을 이어서 고쳐요.
  func edit() {
    editing = editing ?? feed.value.flatMap(PrdEditing.init)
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

  /// 저장하는 동안 이어 적은 것이 있으면 양식을 닫지 않고 이어서 고쳐요.
  func save() async {
    guard let sent = editing else { return }
    await errand.run(.save) {
      let saved = try await client.putPrd(
        path: .init(id: id),
        body: .json(sent.draft.form(version: sent.version)),
      ).ok.body.json
      feed.replace(with: saved)
      if editing != sent, let next = PrdEditing(saved) {
        editing?.carryOn(from: sent, to: next)
      } else {
        editing = nil
      }
      toaster.show("PRD를 수정했어요")
    }
  }

  func rewrite() async {
    await errand.run(.rewrite) {
      try await feed.replace(
        with: client.postPrd(path: .init(id: id)).created.body.json
      )
    }
  }
}
