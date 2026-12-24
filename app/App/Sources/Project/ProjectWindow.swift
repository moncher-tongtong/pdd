import SwiftUI

/// 프로젝트를 고르고, 고른 프로젝트가 있는 서버에 붙어요.
struct ProjectWindow: View {
  @Binding var place: WindowPlace?
  @Environment(Servers.self) private var servers

  var body: some View {
    Group {
      switch place?.server {
      #if os(macOS)
      case .thisMac: LocalWindow(project: project)
      #endif
      case .remote(let url): ServerWindow(session: servers.session(at: url), project: project)
      case nil: ProjectPicker { place = $0 }
      }
    }
    .id(place?.server)
    .windowSurface()
    .modifier(OpensFromNotices())
    .environment(\.openedPlace, $place)
    .onAppear { place = place ?? servers.resumed() }
    .onChange(of: place, initial: true) {
      if let place {
        servers.remember(place)
      }
    }
  }

  private var project: Binding<String?> {
    Binding { place?.project } set: { place?.project = $0 }
  }
}
