import PDDServerApi
import SwiftUI

/// 서버 하나의 이름과 거기서 들어간 프로젝트예요. 로그인이 풀렸으면 로그인하러 가게 해요.
struct KnownDirectory: View {
  let name: String
  let server: ServerID
  let session: Session
  let open: (WindowPlace) -> Void
  /// 목록에서 빼요. 이 Mac의 서버는 빼지 않아서 없어요.
  var forget: (() -> Void)?

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Text(name).font(.headline).accessibilityAddTraits(.isHeader)
        Spacer()
        if let forget {
          Button("목록에서 빼기", systemImage: "xmark", action: forget)
            .labelStyle(.iconOnly)
            .buttonStyle(.touch(.plain))
            .foregroundStyle(.secondary)
        }
      }
      switch session.visit?.state.value1 {
      case .signedIn,
           .new: inside
      case .signedOut: Button("로그인") { open(WindowPlace(server: server)) }
      case nil: waiting(after: session.problem)
      }
    }
    .task { await session.enter() }
  }

  private var inside: some View {
    VStack(alignment: .leading, spacing: 6) {
      ConnectionNotice(status: session.live.status)
      if let directory = session.directory.value {
        DirectoryRows(server: server, session: session, directory: directory, open: open)
      } else {
        waiting(after: session.directory.problem)
      }
    }
    .task { await session.follow() }
  }

  @ContentBuilder
  private func waiting(after problem: String?) -> some View {
    if let problem {
      Text(problem).foregroundStyle(.secondary)
    } else {
      ProgressView().controlSize(.small)
    }
  }
}
