import Foundation

/// 창이 보는 자리예요. 프로젝트를 아직 고르지 않았으면 서버만 있어요.
struct WindowPlace: Codable, Hashable {
  let server: ServerID
  var project: String?
}

extension WindowPlace {
  /// 서버의 주소예요. `pdd serve`가 알려 주는 것처럼 `/projects/<id>`로 끝나면 그 프로젝트를 열어요.
  init?(address: String) {
    guard case .remote(let url) = ServerID(address: address) else { return nil }
    let projects = url.deletingLastPathComponent()
    if
      projects.lastPathComponent == "projects",
      let server = ServerID(address: projects.deletingLastPathComponent().absoluteString)
    {
      self.init(server: server, project: url.lastPathComponent)
    } else {
      self.init(server: .remote(url))
    }
  }
}
