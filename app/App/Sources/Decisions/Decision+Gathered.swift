import Foundation
import PDDServerApi

extension Decision {
  /// 워크스페이스에서 모아 받은 목록의 한 줄이에요.
  init(_ task: Components.Schemas.OverviewTaskDto) {
    id = ID(project: task.project.id, id: task.id)
    kind =
      switch task.kind.value1 {
      case .ask: .ask
      case .prd: .prd
      case .merge: .merge
      case .build: .build
      case .hosting: .hosting
      }
    state =
      switch task.state.value1 {
      case .waiting: .waiting
      case .approved: .approved
      case .returned: .returned
      case .withdrawn: .withdrawn
      }
    requestId = task.requestId
    label = task.label
    topic = task.topic
    createdAt = Date(timeIntervalSince1970: task.createdAt)
    ask = task.ask.map { Ask(question: $0.value1.question, why: $0.value1.why) }
    reason = task.reason
    votes = task.votes.map {
      Vote(
        member: $0.member,
        name: $0.name,
        approve: $0.approve,
        note: $0.note,
        createdAt: $0.createdAt,
      )
    }
    needs = task.needs.map { Need(label: $0.label, count: $0.count, done: $0.done) }
    progress = task.progress
    proposed = task.proposed
    blocked = task.blocked
    doing = task.doing
    prd = nil
    toSee = nil
    serverPlan = nil
  }
}
