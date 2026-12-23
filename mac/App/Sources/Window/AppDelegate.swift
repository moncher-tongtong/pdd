import AppKit

/// 앱을 끄면 앱이 띄운 서버도 꺼져서, 에이전트가 하던 일이 있으면 먼저 물어요.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  let servers: LocalServers = .init()

  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    Task {
      let count = await servers.workCount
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
