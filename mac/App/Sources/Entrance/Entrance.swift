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
        case .signedIn: window
        case .new where session.postponesAccount: window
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

  private var window: some View {
    // 다른 사람이 들어오면 지켜보던 것까지 새로 시작해요.
    MainWindow(session: session, workspace: session.workspace)
      .id(ObjectIdentifier(session.workspace))
  }
}
