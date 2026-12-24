#if !os(macOS)
import UIKit
import UserNotifications

/// 앱에 하나만 있는 것을 들고, 앱이 켜질 때 할 일을 해요.
@MainActor
final class AppDelegate: NSObject, UIApplicationDelegate {
  let session: Session = .init { Server(url: ServerAddress.url(), onSignedOut: $0) }
  let lastPlace: LastPlace = .init()
  private(set) lazy var notifier: Notifier = .init(session: session)

  /// 앱을 켠 알림을 놓치지 않으려면 다 켜지기 전에 받을 곳을 정해야 해요.
  func application(
    _: UIApplication,
    willFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]?,
  ) -> Bool {
    UNUserNotificationCenter.current().delegate = notifier
    Task { await notifier.followBadge() }
    Task { await notifier.follow() }
    // 창이 있는 앱에서는 이 일을 델리게이트의 메서드로 알려 주지 않아요.
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(didBecomeActive),
      name: UIApplication.didBecomeActiveNotification,
      object: nil,
    )
    return true
  }

  @objc
  private func didBecomeActive() {
    Task { await notifier.checkPermission() }
  }
}
#endif
