import SwiftUI

@main
struct PDDApp: App {
  @AppStorage(ServerAddress.key) private var address: ServerAddress = .initial

  var body: some Scene {
    WindowGroup {
      MainWindow(address: address).id(address).tint(Theme.accent)
    }
    .defaultSize(width: 1240, height: 780)
    .commands {
      GoMenu()
      DeskMenu()
    }

    Settings {
      ServerSettings()
    }
  }
}
