#if os(macOS)
import AppKit
import UserNotifications

/// 앱에 하나만 있는 것을 들고, 앱이 켜지고 꺼질 때 할 일을 해요.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  let session: Session = .init { Server(url: ServerAddress.url(), onSignedOut: $0) }
  let lastPlace: LastPlace = .init()
  private(set) lazy var notifier: Notifier = .init(session: session)
  private(set) lazy var runner: Runner = .init(session: session)

  /// 앱을 켠 알림을 놓치지 않으려면 다 켜지기 전에 받을 곳을 정해야 해요.
  func applicationWillFinishLaunching(_: Notification) {
    UNUserNotificationCenter.current().delegate = notifier
    Appearance.saved.apply()
    Task { await notifier.followBadge() }
    Task { await notifier.follow() }
    Task { await runner.follow() }
  }

  func applicationDidBecomeActive(_: Notification) {
    Task { await notifier.checkPermission() }
  }

  /// 러너가 하던 일을 거둘 때까지 기다렸다가 꺼져요.
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    Task {
      await sender.reply(toApplicationShouldTerminate: runner.quit(ifAllowed: confirms))
    }
    return .terminateLater
  }

  private func confirms(stopping working: Int) -> Bool {
    let alert = NSAlert()
    alert.messageText = "진행 중인 작업 \(working)개가 멈춰요"
    alert.informativeText = "구현과 배포는 Nod를 다시 켜면 계속해요. AI의 답변과 PRD 쓰기, 아이디어 요약은 다시 요청해야 해요."
    alert.addButton(withTitle: "종료")
    alert.addButton(withTitle: "취소")
    return alert.runModal() == .alertFirstButtonReturn
  }
}
#endif
