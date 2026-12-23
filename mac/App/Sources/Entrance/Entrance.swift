import PDDApi
import SwiftUI

/// 누가 쓰는지 알아본 뒤에 화면을 열어요.
struct Entrance: View {
  @State private var session: Session

  init(url: URL) {
    _session = State(initialValue: Session { Server(url: url, onSignedOut: $0) })
  }

  var body: some View {
    Group {
      if let visit = session.visit {
        switch visit.state.value1 {
        case .signedIn: MainWindow(session: session)
        case .new where session.postponesAccount: MainWindow(session: session)
        case .new: AccountForm(session: session, purpose: .first)
        case .signedOut: AccountForm(session: session, purpose: .signIn)
        }
      } else if let problem = session.problem {
        ContentUnavailableView(
          "연결 안 됨",
          systemImage: "wifi.exclamationmark",
          description: Text(problem),
        )
      } else {
        ProgressView().controlSize(.small)
      }
    }
    .task { await session.follow() }
  }
}
