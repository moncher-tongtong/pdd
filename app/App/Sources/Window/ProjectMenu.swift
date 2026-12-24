import PDDServerApi
import SwiftUI

/// 보고 있는 프로젝트의 이름이에요. 누르면 다른 프로젝트를 열거나, 둘러보거나 초대받아서 들어가요.
struct ProjectMenu: View {
  let session: Session
  @State private var browsed: Components.Schemas.WorkspaceDto?
  @State private var isEnteringCode = false
  @Environment(\.openedPlace) private var place
  private var open: ProjectOpener = .init()

  var body: some View {
    let current = place.wrappedValue
    let directory = session.directory.value
    Menu {
      ForEach(directory?.workspaces ?? [], id: \.id) { workspace in
        Section(workspace.title) {
          ForEach(workspace.projects, id: \.id) { project in
            Button(
              project.name,
              systemImage: project.id == current?.project ? "checkmark" : "folder",
            ) {
              openProject(project.id)
            }
          }
          if workspace.open > 0 {
            Button("프로젝트 둘러보기…") { browsed = workspace }
          }
        }
      }
      Divider()
      if session.visit?.name != nil {
        Button("초대 코드 넣기…") { isEnteringCode = true }
      }
      Button("다른 프로젝트 열기…") { open(nil) }
    } label: {
      HStack(spacing: 6) {
        Text(directory?.project(current?.project)?.name ?? "").font(.headline).lineLimit(1)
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
    .sheet(item: $browsed) { ProjectBrowser(workspace: $0, session: session, open: openProject) }
    .sheet(isPresented: $isEnteringCode) { InviteCodeForm(session: session, open: openProject) }
  }

  private func openProject(_ project: String) {
    if let server = place.wrappedValue?.server {
      open(WindowPlace(server: server, project: project))
    }
  }
}
