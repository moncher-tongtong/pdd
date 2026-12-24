import PDDServerApi
import SwiftUI

/// 붙어 본 서버 하나예요. 들어간 프로젝트를 바로 골라요.
struct KnownServer: View {
  let server: ServerID
  let open: (WindowPlace) -> Void
  @Environment(Servers.self) private var servers
  #if os(macOS)
  @Environment(LocalServer.self) private var local
  #endif

  var body: some View {
    switch server {
    #if os(macOS)
    case .thisMac:
      if local.problem == nil, let url = local.server?.url {
        KnownDirectory(name: "이 Mac", session: servers.session(at: url), open: open(project:))
          .id(url)
      } else {
        VStack(alignment: .leading, spacing: 8) {
          Text("이 Mac").font(.headline)
          if let problem = local.problem {
            RefusalLabel(reason: problem)
            Button("다시 띄우기") { local.start() }
          } else {
            ProgressView().controlSize(.small)
          }
        }
      }
    #endif

    case .remote(let url):
      let session = servers.session(at: url)
      let address = [url.host(), url.port.map(String.init)].compactMap(\.self)
        .joined(separator: ":")
      KnownDirectory(
        name: session.visit?.server ?? address,
        session: session,
        open: open(project:),
      ) { servers.forget(server) }
    }
  }

  private func open(project: String?) {
    open(WindowPlace(server: server, project: project))
  }
}
