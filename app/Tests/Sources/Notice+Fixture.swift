import PDDServerApi
@testable import PDD

extension Notice {
  static func fixture(
    _ kind: Components.Schemas.NoticeKind = .task,
    id: String = "a",
    of request: String = "request",
    in project: String = FakeServer.project,
    workspace: String = "a",
  ) -> Self {
    .init(
      id: id,
      project: .init(name: project, id: project),
      workspace: workspace,
      kind: .init(value1: kind),
      requestId: request,
      taskId: kind == .task ? id : nil,
      title: "인사말 바꾸기",
      body: "결정할 일이 올라왔어요.",
      at: 0,
    )
  }
}
