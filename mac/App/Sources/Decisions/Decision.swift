import Foundation
import PDDApi

typealias Prd = Components.Schemas.PrdDto

/// 사람이 결정해야 에이전트가 다음으로 가는 일 하나예요. 서버는 task라고 불러요.
struct Decision: Identifiable, Equatable {
  typealias Kind = Components.Schemas.TaskKind
  typealias State = Components.Schemas.TaskState
  typealias Ask = Components.Schemas.PrdAskDto
  typealias Vote = Components.Schemas.VoteDto
  typealias Need = Components.Schemas.NeedProgressDto

  let id: String
  let kind: Kind
  let state: State
  let requestId: String
  /// 어느 요청의 결정인지예요.
  let label: String
  /// 무엇을 결정하는지예요.
  let topic: String
  let createdAt: Date
  let ask: Ask?
  let votes: [Vote]
  let needs: [Need]
  /// 내가 결정할 차례인지예요.
  let mine: Bool
  /// 지금 내가 결정할 수 없는 까닭이에요.
  let blocked: String?
  let prd: Prd?
  /// AI가 이 결정을 받아 지금 하는 일이에요.
  let doing: String?
}

extension Decision {
  init(_ task: Components.Schemas.TaskDto) {
    id = task.id
    kind = task.kind.value1
    state = task.state.value1
    requestId = task.requestId
    label = task.label
    topic = task.topic
    createdAt = Date(timeIntervalSince1970: task.createdAt)
    ask = task.ask?.value1
    votes = task.votes
    needs = task.needs
    mine = task.mine
    blocked = task.blocked
    prd = task.prd?.value1
    doing = task.doing
  }

  /// 답 칸에 미리 적어 둘 말이에요. 먼저 답한 사람이 있으면 그 답을, 없으면 AI가 추천한 답을 써요.
  var proposedAnswer: String {
    votes.last?.note ?? ask?.suggestion ?? ""
  }
}
