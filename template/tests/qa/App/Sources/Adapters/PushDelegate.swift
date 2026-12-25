import UIKit
import UserNotifications

final class PushDelegate: NSObject, UIApplicationDelegate,
  @MainActor UNUserNotificationCenterDelegate
{
  let push: Push = .init()

  func application(
    _: UIApplication,
    didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]? = nil,
  ) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    return true
  }

  /// `async`로 적으면 메인 스레드 밖에서 끝나서 앱이 꺼져요.
  func userNotificationCenter(
    _: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler finish: @escaping () -> Void,
  ) {
    push.opened = response.notification.request.content.body
    finish()
  }

  func userNotificationCenter(
    _: UNUserNotificationCenter,
    willPresent _: UNNotification,
    withCompletionHandler finish: @escaping (UNNotificationPresentationOptions) -> Void,
  ) {
    finish(.banner)
  }
}
