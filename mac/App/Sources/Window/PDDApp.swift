import SwiftUI

@main
struct PDDApp: App {
  /// 프로젝트를 고르지 않은 창을 새로 열 때 써요.
  static let projectWindow = "project"

  @NSApplicationDelegateAdaptor private var delegate: AppDelegate
  @State private var projects: Projects = .init()

  var body: some Scene {
    WindowGroup(id: Self.projectWindow, for: Project.self) { $project in
      ProjectWindow(project: $project, servers: delegate.servers)
        .environment(projects)
        .environment(delegate.notifier)
        .tint(Theme.accent)
    }
    .defaultSize(width: 1240, height: 780)
    .commands {
      SettingsMenu()
      NewMenu()
      ViewMenu()
      GoMenu()
      DeskMenu()
    }
  }
}
