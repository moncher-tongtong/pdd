import SwiftUI

/// 프로젝트를 고르고, 고른 프로젝트가 있는 서버에 붙어요.
struct ProjectWindow: View {
  @Binding var place: WindowPlace?
  @State private var id: UUID = .init()
  @Environment(Servers.self) private var servers
  @Environment(Notifier.self) private var notifier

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
    .onAppear {
      let start = place ?? servers.resumed()
      place = start
      notifier.places[id] = start
    }
    .onChange(of: place, initial: true) {
      if let place {
        servers.remember(place)
      }
    }
    .onChange(of: place) { notifier.places[id] = place }
    .onDisappear { notifier.places[id] = nil }
  }

  private var project: Binding<String?> {
    Binding { place?.project } set: { place?.project = $0 }
  }
}
