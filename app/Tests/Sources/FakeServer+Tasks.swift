import PDDApi
@testable import PDD

extension FakeServer {
  /// 워크스페이스의 결정으로 모아 내놓는 것이에요.
  private struct Gathered: Encodable {
    private enum Key: String, CodingKey {
      case project
    }

    let task: Components.Schemas.TaskDto

    func encode(to encoder: any Encoder) throws {
      try task.encode(to: encoder)
      var container = encoder.container(keyedBy: Key.self)
      try container.encode(["id": FakeServer.project, "name": "Shop"], forKey: .project)
    }
  }

  /// 결정은 워크스페이스의 것을 한 번에 받고, 정할 것은 하나씩 다시 받아요.
  func answer(tasks: [Components.Schemas.TaskDto]) throws {
    try answer("getWorkspaceTasks", with: [
      "mine": tasks.filter(\.mine).map(Gathered.init),
      "others": [],
      "closed": tasks.filter { !$0.mine }.map(Gathered.init),
    ])
    for task in tasks {
      try answer("getTask", of: task.id, with: task)
    }
  }

  /// 내가 정할 결정이 이만큼 있어요.
  func answer(waiting count: Int) throws {
    try answer(tasks: (0 ..< count).map { .fixture(id: "\($0)") })
  }
}
