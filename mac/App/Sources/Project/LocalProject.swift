#if os(macOS)
import SwiftUI

/// 이 컴퓨터에 있는 프로젝트예요. 서버가 뜰 때까지 기다려요.
struct LocalProject: View {
  let server: LocalServer
  let name: String

  var body: some View {
    if let problem = server.problem {
      ServerTrouble(name: name, problem: problem) {
        Task { await server.run() }
      }
    } else if let url = server.url {
      Entrance(url: url).id(url)
        .environment(\.nearbyHost, server.isOwned ? server : nil)
    } else {
      VStack(spacing: 12) {
        ProgressView().controlSize(.small)
        Text("서버를 띄우고 있어요").foregroundStyle(.secondary)
      }
      .navigationTitle(name)
    }
  }
}
#endif
