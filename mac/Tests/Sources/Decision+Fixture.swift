import Foundation
import PDDApi
@testable import PDD

extension Decision {
  static func fixture(
    id: String = "a",
    state: State = .waiting,
    ask: Ask? = nil,
    votes: [Vote] = [],
  ) -> Decision {
    Decision(
      id: id,
      kind: ask == nil ? .prd : .ask,
      state: state,
      label: "인사말 바꾸기",
      topic: "PRD 확정",
      createdAt: .init(timeIntervalSince1970: 0),
      ask: ask,
      votes: votes,
      needs: [],
      mine: state == .waiting,
      blocked: nil,
      prd: nil,
      doing: nil,
    )
  }
}
