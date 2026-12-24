import PDDApi
@testable import PDD

extension FakeServer {
  private struct Gathered: Encodable {
    /// 모아 받은 결정에는 어느 프로젝트의 것인지가 붙어요.
    struct Row: Encodable {
      private enum Key: String, CodingKey {
        case project
      }

      let task: Components.Schemas.TaskDto
      let project: String

      func encode(to encoder: any Encoder) throws {
        try task.encode(to: encoder)
        var container = encoder.container(keyedBy: Key.self)
        try container.encode(["id": project, "name": project], forKey: .project)
      }
    }

    let mine: [Row]
    let others: [Row]
    let closed: [Row]
    let problem: String?
  }

  /// 워크스페이스의 결정이에요. 내 차례인 것과 끝난 것으로 나눠 내놓고, 하나씩 물어도 답해요. 다른 프로젝트의 것은 프로젝트의 id마다 줘요.
  func answer(
    tasks: [Components.Schemas.TaskDto],
    and elsewhere: [String: [Components.Schemas.TaskDto]] = [:],
    problem: String? = nil,
  ) throws {
    let all = elsewhere.merging([Self.project: tasks]) { $1 }.sorted { $0.key > $1.key }
    let rows = all.flatMap { project, tasks in
      tasks.map { Gathered.Row(task: $0, project: project) }
    }
    try answer("getWorkspaceTasks", with: Gathered(
      mine: rows.filter(\.task.mine),
      others: [],
      closed: rows.filter { !$0.task.mine },
      problem: problem,
    ))
    for row in rows {
      try answer("getTask", in: row.project, of: row.task.id, with: row.task)
    }
  }
}
