import Foundation

/// 창이 보는 자리예요. 프로젝트나, 들어간 프로젝트가 없는 워크스페이스를 봐요. 둘 다 없으면 그 서버에서 어디를 볼지 골라요.
struct WindowPlace: Codable, Hashable {
  let server: ServerID
  var project: String? {
    didSet { workspace = nil }
  }

  /// 들어간 프로젝트가 없는 워크스페이스예요. 거기서 프로젝트를 열면 이 자리는 프로젝트의 것이 돼요.
  private(set) var workspace: String?

  init(server: ServerID, project: String? = nil) {
    self.server = server
    self.project = project
  }

  init(server: ServerID, workspace: String) {
    self.server = server
    self.workspace = workspace
  }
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
