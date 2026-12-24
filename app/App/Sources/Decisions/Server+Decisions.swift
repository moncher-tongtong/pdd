import PDDServerApi

extension Server {
  func decisions(in workspace: String) async throws -> GatheredDecisions {
    let tasks = try await client.getWorkspaceTasks(path: .init(id: workspace)).ok.body.json
    return GatheredDecisions(
      mine: tasks.mine.map(Decision.init),
      others: tasks.others.map(Decision.init),
      closed: tasks.closed.map(Decision.init),
      problem: tasks.problem,
    )
  }
}
