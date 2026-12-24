import PDDServerApi
import SwiftUI

/// 서버 하나에서 볼 프로젝트를 골라요. 볼 수 있는 프로젝트가 하나뿐이고 이미 들어가 있으면 고르게 하지 않고 바로 열어요.
struct ProjectChooser: View {
  let session: Session
  let directory: Directory
  let open: (String) -> Void

  var body: some View {
    CenteredForm(width: 440, spacing: 22) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트 고르기").font(.title.weight(.semibold))
        Text(session.visit?.server ?? "").foregroundStyle(.secondary)
      }
      DirectoryRows(session: session, directory: directory, open: open)
    }
    .modifier(ProjectExit())
    .navigationTitle(session.visit?.server ?? "")
    .onChange(of: directory.only, initial: true) {
      if let only = directory.only {
        open(only)
      }
    }
  }
}
