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
      switch session.visit?.state.value1 {
      case .signedIn: window
      case .new where session.postponesAccount: window
      case .new: AccountForm(session: session, purpose: .first).modifier(ProjectExit())
      case .signedOut: AccountForm(session: session, purpose: .signIn).modifier(ProjectExit())
      case nil: waiting.modifier(ProjectExit())
      }
    }
    .task { await session.follow() }
  }

  private var window: some View {
    // 다른 사람이 들어오면 지켜보던 것까지 새로 시작해요.
    MainWindow(session: session, workspace: session.workspace)
      .id(ObjectIdentifier(session.workspace))
  }

  @ContentBuilder
  private var waiting: some View {
    if let problem = session.problem {
      ContentUnavailableView(
        "연결 안 됨",
        systemImage: "wifi.exclamationmark",
        description: Text(problem),
      )
    } else {
      ProgressView().controlSize(.small)
    }
  }
}
