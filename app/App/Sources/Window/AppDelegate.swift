#if os(macOS)
import AppKit
import UserNotifications

/// 앱에 하나만 있는 것을 들고, 앱이 켜지고 꺼질 때 할 일을 해요.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  let servers: Servers = .init()
  let local: LocalServer = .init()
  let notifier: Notifier = .init()

  /// 앱을 켠 알림을 놓치지 않으려면 다 켜지기 전에 받을 곳을 정해야 해요.
  func applicationWillFinishLaunching(_: Notification) {
    UNUserNotificationCenter.current().delegate = notifier
    Appearance.saved.apply()
    Task { await notifier.followBadge() }
    Task {
      await notifier.follow { [servers, local] in
        var sessions = servers.remoteSessions
        sessions[.thisMac] = local.server.map { servers.session(at: $0.url) }
        return sessions
      }
    }
    // 이 Mac의 폴더를 연 적이 없으면 다른 곳의 서버만 쓰는 사람일 수 있어서 띄우지 않아요.
    if servers.recent.contains(where: { $0.server == .thisMac }) {
      local.start()
    }
  }

  func applicationDidBecomeActive(_: Notification) {
    Task { await notifier.checkPermission() }
  }

  /// 앱을 끄면 앱이 띄운 서버도 꺼져서, 에이전트가 하던 일이 있으면 먼저 물어요.
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    Task {
      let count = await local.workCount
      sender.reply(toApplicationShouldTerminate: count == 0 || confirms(stopping: count))
    }
    return .terminateLater
  }

  private func confirms(stopping count: Int) -> Bool {
    let alert = NSAlert()
    alert.messageText = "AI가 하고 있는 일 \(count)개가 멈춰요"
    alert.informativeText = "앱을 끄면 서버도 함께 꺼져요."
    alert.addButton(withTitle: "끄기")
    alert.addButton(withTitle: "취소")
    return alert.runModal() == .alertFirstButtonReturn
  }
}
#endif
