import SwiftUI

/// 프로젝트를 고르고, 고른 프로젝트의 서버에 붙어요.
struct ProjectWindow: View {
  @Binding var project: Project?
  let servers: LocalServers
  @Environment(Projects.self) private var projects

  var body: some View {
    Group {
      if let project, project.isFolder {
        LocalProject(server: servers.server(for: project.url), name: project.name)
      } else if let project {
        Entrance(url: project.url)
      } else {
        ProjectPicker { project = $0 }
      }
    }
    .id(project)
    .frame(minWidth: 900, minHeight: 560)
    .containerBackground(Theme.surface, for: .window)
    .modifier(OpensFromNotices(project: project))
    .onAppear { project = project ?? projects.resumed() }
    .onChange(of: project, initial: true) {
      if let project {
        projects.remember(project)
      }
    }
  }
}
