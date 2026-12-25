import PDDServerApi
import SwiftUI

/// 보고 있는 워크스페이스의 이름이에요. 누르면 조직마다 묶은 다른 워크스페이스를 열거나, 새로 만들거나 초대받아서 들어가요.
struct WorkspaceMenu: View {
  let session: Session
  let window: WindowDesk
  #if os(macOS)
  @State private var isChoosingFolder = false
  private let openProject: ProjectOpener = .init()
  #endif
  private let open: WorkspaceOpener = .init()

  var body: some View {
    Menu {
      ForEach(session.directory.value?.organizations ?? [], id: \.id) { organization in
        Section("조직 · \(organization.title)") {
          if let problem = organization.problem {
            Text(problem)
          }
          ForEach(organization.workspaces, id: \.id) { workspace in
            let isCurrent = workspace.id == window.workspace.id
            let waiting = session.notices.waiting(in: workspace.id)
            Button { open(workspace, from: window) } label: {
              Label(workspace.title, systemImage: isCurrent ? "checkmark" : "square.stack")
              if !isCurrent, waiting > 0 {
                Text("결정할 일 \(waiting)개")
              }
            }
          }
          if organization.manages {
            Button("워크스페이스 만들기…") { window.placeSheet = .newWorkspace(organization) }
          }
        }
      }
      Divider()
      if window.workspace.browsable {
        Button("프로젝트 둘러보기…") { window.placeSheet = .browser }
      }
      #if os(macOS)
      if !window.workspace.guest {
        Button("앱 폴더로 프로젝트 만들기…") { isChoosingFolder = true }
      }
      #endif
      Button("조직 만들기…") { window.placeSheet = .newOrganization }
      Button("초대 코드 입력…") { window.placeSheet = .inviteCode }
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
    #if os(macOS)
    .folderImporter(isPresented: $isChoosingFolder, target: .new(window.workspace)) {
      openProject($0, from: window)
    } ask: {
      window.placeSheet = .link($0)
    }
    #endif
  }
}
