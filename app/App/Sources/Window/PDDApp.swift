import SwiftUI

@main
struct PDDApp: App {
  #if os(macOS)
  @NSApplicationDelegateAdaptor private var delegate: AppDelegate
  #else
  @UIApplicationDelegateAdaptor private var delegate: AppDelegate
  #endif
  @State private var isOpening = true

  var body: some Scene {
    WindowGroup(for: WindowPlace.self) { $place in
      ProjectWindow(place: $place)
        .environment(delegate.session)
        .environment(delegate.lastPlace)
        .environment(delegate.notifier)
        #if os(macOS)
        .environment(delegate.runner)
        #endif
        .tint(Theme.accent)
        .touchDefaults()
        .modifier(OpensWithSplash(isOpening: $isOpening))
        .modifier(FollowsAppearance())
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
