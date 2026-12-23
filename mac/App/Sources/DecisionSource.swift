/// 결정할 일을 받고 결정을 보내는 곳이에요.
protocol DecisionSource: Sendable {
  func decisions() async throws -> [Decision]
  func send(_ ballot: Ballot, to id: Decision.ID) async throws -> Decision
}
