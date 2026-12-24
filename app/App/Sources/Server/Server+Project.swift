import Foundation
import PDDApi

extension Server {
  /// 이 서버가 맡은 프로젝트 하나의 것을 다뤄요.
  func client(of project: String) -> Client {
    Client(
      serverURL: url.appending(path: "projects/\(project)"),
      transport: transport,
      middlewares: middlewares,
    )
  }
}
