#if os(macOS)
import SwiftUI

/// 이 Mac의 서버에 있는 프로젝트의 창이에요. 서버가 뜰 때까지 기다려요.
struct LocalWindow: View {
  @Binding var project: String?
  @Environment(LocalServer.self) private var local
  @Environment(Servers.self) private var servers

  var body: some View {
    if let problem = local.problem {
      ServerTrouble(problem: problem) { local.start() }
    } else if let url = local.server?.url {
      ServerWindow(session: servers.session(at: url), project: $project).id(url)
        .environment(\.nearbyHost, local.isOwned ? local : nil)
    } else {
      VStack(spacing: 12) {
        ProgressView().controlSize(.small)
        Text("서버를 띄우고 있어요").foregroundStyle(.secondary)
      }
      .navigationTitle("이 Mac")
    }
  }
}
#endif
