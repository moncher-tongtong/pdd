import SwiftUI

@main
struct PDDApp: App {
  @AppStorage(ServerAddress.key) private var address: ServerAddress = .initial

  var body: some Scene {
    WindowGroup {
      MainWindow(server: address.url).id(address)
    }
    .defaultSize(width: 1100, height: 720)

    Settings {
      ServerSettings()
    }
  }
}
