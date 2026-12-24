#if os(macOS)
import Foundation
import PDDApi

/// 프로젝트 폴더마다 하나씩 띄운 서버예요. 창을 닫아도 에이전트가 하던 일은 이어져요.
@MainActor
final class LocalServers {
  private var servers: [URL: LocalServer] = [:]

  /// 앱을 끄면 멈출 일의 수예요.
  var workCount: Int {
    get async {
      var count = 0
      for server in servers.values where server.isOwned {
        if let url = server.url {
          count += await (try? Server(url: url).client.getWorks().ok.body.json.count) ?? 0
        }
      }
      return count
    }
  }

  func server(for folder: URL) -> LocalServer {
    if let server = servers[folder] {
      return server
    }
    let server = LocalServer(folder: folder)
    servers[folder] = server
    Task { await server.run() }
    return server
  }
}
#endif
