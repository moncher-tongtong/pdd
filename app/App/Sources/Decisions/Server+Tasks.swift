import Foundation
import PDDServerApi

extension Server {
  /// 워크스페이스의 결정 가운데 이 프로젝트의 것이에요. 프로젝트의 결정과 칸이 같아서, `PDDApi`의 타입으로 읽게 JSON으로 줘요.
  func tasks(of project: String, in workspace: String) async throws -> Data {
    let tasks = try await client.getWorkspaceTasks(path: .init(id: workspace)).ok.body.json
    return try JSONEncoder()
      .encode((tasks.mine + tasks.others + tasks.closed).filter { $0.project.id == project })
  }
}
