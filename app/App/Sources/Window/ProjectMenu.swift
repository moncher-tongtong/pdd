import SwiftUI

/// 보고 있는 프로젝트의 이름이에요. 누르면 다른 프로젝트를 열어요.
struct ProjectMenu: View {
  let name: String
  @Environment(Projects.self) private var projects
  private var open: ProjectOpener = .init()

  var body: some View {
    Menu {
      ForEach(projects.recent, id: \.self) { project in
        Button(project.name, systemImage: project.isFolder ? "folder" : "network") {
          open(project)
        }
      }
      Divider()
      Button("다른 프로젝트 열기…") { open(nil) }
    } label: {
      HStack(spacing: 6) {
        Text(name).font(.headline).lineLimit(1)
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
