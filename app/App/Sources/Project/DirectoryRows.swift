import PDDServerApi
import SwiftUI

/// 한 서버에서 들어간 프로젝트예요. 초대 코드를 넣으면 늘어나요. 열 수 있는 프로젝트가 없어도 다른 계정으로 바꿀 수 있게 로그아웃도 여기에 둬요.
struct DirectoryRows: View {
  let session: Session
  let directory: Directory
  let open: (String) -> Void
  @State private var isEnteringCode = false

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      ForEach(directory.workspaces, id: \.id) { workspace in
        Text(workspace.title)
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .padding(.leading, 8)
          .padding(.vertical, 4)
          .accessibilityAddTraits(.isHeader)
        ForEach(workspace.projects, id: \.id) { project in
          Button { open(project.id) } label: { ProjectRow(project: project) }
            .buttonStyle(.quietRow(isSelected: false))
        }
        if workspace.projects.isEmpty {
          nothing
        }
      }
      if directory.workspaces.isEmpty {
        nothing
      }
      if let name = session.visit?.name {
        row("초대 코드 넣기", symbol: "ticket") { isEnteringCode = true }
        row("\(name) 계정에서 로그아웃", symbol: "rectangle.portrait.and.arrow.right") {
          Task { await session.signOut() }
        }
        RefusalLabel(reason: session.errand.refusal(of: .signOut)).padding(.horizontal, 8)
      }
    }
    .padding(.horizontal, -8)
    .sheet(isPresented: $isEnteringCode) { InviteCodeForm(session: session) }
  }

  private var nothing: some View {
    Text("아직 들어간 프로젝트가 없어요. 받은 초대 코드를 넣으면 여기에 나와요.")
      .foregroundStyle(.secondary)
      .padding(.horizontal, 8)
      .padding(.vertical, 6)
  }

  private func row(
    _ title: String,
    symbol: String,
    action: @escaping () -> Void,
  ) -> some View {
    Button(action: action) {
      HStack(spacing: 10) {
        Image(systemName: symbol).glyphColumn(width: 18).accessibilityHidden(true)
        Text(title)
      }
      .foregroundStyle(.secondary)
      .padding(.vertical, 3)
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
