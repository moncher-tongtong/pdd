#if os(macOS)
import AppKit
import UserNotifications

/// 앱에 하나만 있는 것을 들고, 앱이 켜질 때 할 일을 해요.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  let session: Session = .init { Server(url: ServerAddress.url(), onSignedOut: $0) }
  let lastPlace: LastPlace = .init()
  private(set) lazy var notifier: Notifier = .init(session: session)

  /// 앱을 켠 알림을 놓치지 않으려면 다 켜지기 전에 받을 곳을 정해야 해요.
  func applicationWillFinishLaunching(_: Notification) {
    UNUserNotificationCenter.current().delegate = notifier
    Appearance.saved.apply()
    Task { await notifier.followBadge() }
    Task { await notifier.follow() }
  }

  func applicationDidBecomeActive(_: Notification) {
    Task { await notifier.checkPermission() }
  }
}
#endif
