import SwiftUI

/// 프로젝트를 고르고, 고른 프로젝트의 서버에 붙어요.
struct ProjectWindow: View {
  @Binding var project: Project?
  let delegate: AppDelegate
  @Environment(Projects.self) private var projects

  var body: some View {
    Group {
      if let project, project.isFolder {
        #if os(macOS)
        LocalProject(server: delegate.servers.server(for: project.url), name: project.name)
        #endif
      } else if let project {
        Entrance(url: project.url)
      } else {
        ProjectPicker { project = $0 }
      }
    }
    .id(project)
    .windowSurface()
    .modifier(OpensFromNotices(project: project))
    .environment(\.openedProject, $project)
    .onAppear { project = project ?? projects.resumed() }
    .onChange(of: project, initial: true) {
      if let project {
        projects.remember(project)
      }
    }
  }
}
