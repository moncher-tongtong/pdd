import PDDServerApi
import SwiftUI

/// 보고 있는 워크스페이스의 이름이에요. 누르면 다른 워크스페이스를 열거나, 둘러보거나 초대받아서 들어가요.
struct WorkspaceMenu: View {
  let session: Session
  let window: WindowDesk
  private let open: WorkspaceOpener = .init()

  var body: some View {
    Menu {
      let directory = session.directory.value
      Section(directory?.organization?.value1.title ?? "워크스페이스") {
        ForEach(directory?.workspaces ?? [], id: \.id) { workspace in
          let isCurrent = workspace.id == window.workspace.id
          let waiting = session.notices.waiting(in: workspace.id)
          Button { open(workspace, from: window) } label: {
            Label(workspace.title, systemImage: isCurrent ? "checkmark" : "square.stack")
            if !isCurrent, waiting > 0 {
              Text("결정할 일 \(waiting)개")
            }
          }
        }
      }
      Divider()
      if window.workspace.browsable {
        Button("프로젝트 둘러보기…") { window.placeSheet = .browser }
      }
      if let newWorkspace = session.directory.value?.newWorkspace?.value1 {
        Button("워크스페이스 만들기…") { window.placeSheet = .newWorkspace(newWorkspace) }
      }
      if session.visit?.name != nil {
        Button("초대 코드 넣기…") { window.placeSheet = .inviteCode }
      }
    } label: {
      HStack(spacing: 6) {
        Text(window.title).font(.headline).lineLimit(1)
        Image(systemName: "chevron.down")
          .font(.caption2.weight(.semibold))
          .foregroundStyle(.tertiary)
          .accessibilityHidden(true)
        Spacer(minLength: 0)
      }
    }
    .menuStyle(.button)
    .menuIndicator(.hidden)
    .buttonStyle(.quietRow(isSelected: false))
  }
}
