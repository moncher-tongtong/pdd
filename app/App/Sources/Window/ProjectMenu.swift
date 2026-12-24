import PDDServerApi
import SwiftUI

/// 보고 있는 프로젝트의 이름이에요. 누르면 다른 프로젝트를 열거나, 초대받은 프로젝트에 들어가요.
struct ProjectMenu: View {
  let session: Session
  @State private var isEnteringCode = false
  @Environment(\.openedPlace) private var place
  private var open: ProjectOpener = .init()

  var body: some View {
    let current = place.wrappedValue
    let directory = session.directory.value
    Menu {
      if let server = current?.server {
        ForEach(directory?.workspaces ?? [], id: \.id) { workspace in
          Section(workspace.title) {
            ForEach(workspace.projects, id: \.id) { project in
              Button(
                project.name,
                systemImage: project.id == current?.project ? "checkmark" : "folder",
              ) {
                open(WindowPlace(server: server, project: project.id))
              }
            }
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
    .sheet(isPresented: $isEnteringCode) { InviteCodeForm(session: session) }
  }
}
