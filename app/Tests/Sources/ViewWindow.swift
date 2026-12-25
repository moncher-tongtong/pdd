import AppKit
import SwiftUI
import Testing

/// 화면에 내놓지 않는 창에 뷰를 띄우고, 앱이 받는 것처럼 키를 눌러요.
@MainActor
struct ViewWindow {
  /// 시트를 몇 번이나 닫으라고 받았는지 세요.
  final class Window: NSWindow {
    private(set) var closings = 0

    override func endSheet(_ sheet: NSWindow, returnCode: NSApplication.ModalResponse) {
      closings += 1
      super.endSheet(sheet, returnCode: returnCode)
    }
  }

  let window: Window

  init(_ view: some View) async throws {
    // 시트가 움직이는 동안 AppKit이 런 루프를 안에서 또 돌리는데, 그때 SwiftUI가 같은 시트를 다시 닫으면 가끔 죽어요.
    UserDefaults.standard.register(defaults: ["NSWindowResizeTime": 0])
    // AppKit이 단추가 한 일에서 난 예외를 삼키면 테스트가 끝나지 않아요. 앱을 꺼야 까닭이 남아요.
    UserDefaults.standard.register(defaults: ["NSApplicationCrashOnExceptions": true])
    window = Window(
      contentRect: CGRect(x: 0, y: 0, width: 1240, height: 780),
      styleMask: [.titled],
      backing: .buffered,
      defer: false,
    )
    window.isReleasedWhenClosed = false
    window.contentView = NSHostingView(rootView: view)
    // 시트는 화면에 나온 창에만 붙어서, 보이지 않게 해서 맨 뒤에 내놓아요.
    window.alphaValue = 0
    window.orderBack(nil)
    try await settle()
  }

  /// 바뀐 상태가 화면에 닿기를 기다려요.
  func settle() async throws {
    window.contentView?.layoutSubtreeIfNeeded()
    try await Task.sleep(for: .milliseconds(100))
    window.contentView?.layoutSubtreeIfNeeded()
  }

  /// 화면을 읽어 주는 순서대로 모은 이름이에요.
  func spoken() async throws -> [String] {
    try await read("accessibilityLabel")
  }

  /// 이름이 아니라 내용으로 읽어 주는, 누를 수 없는 글이에요.
  func written() async throws -> [String] {
    try await read("accessibilityValue")
  }

  /// SwiftUI는 읽어 주는 앱이 있을 때만 읽을 것을 만들어서, 모으는 동안 있다고 알려요.
  private func read(_ key: String) async throws -> [String] {
    announceReader(true)
    defer { announceReader(false) }
    try await settle()
    return window.contentView.map { texts(key, in: $0) } ?? []
  }

  private func announceReader(_ isOn: Bool) {
    NSApp.perform(
      NSSelectorFromString("accessibilitySetValue:forAttribute:"),
      with: isOn as NSNumber,
      with: "AXEnhancedUserInterface",
    )
  }

  /// SwiftUI가 만든 것은 `NSAccessibilityProtocol`이라고 밝히지 않아서 이름으로 물어요.
  private func texts(_ key: String, in element: NSObject) -> [String] {
    let text = element.value(forKey: key) as? String
    let children = element.value(forKey: "accessibilityChildren") as? [NSObject]
    return [text].compactMap(\.self) + (children ?? []).flatMap { texts(key, in: $0) }
  }

  /// 고칠 수 있는 글의 칸이에요. 위에 있는 것부터예요.
  var editors: [NSTextView] {
    func editors(in view: NSView) -> [NSTextView] {
      [view as? NSTextView].compactMap(\.self) + view.subviews.flatMap(editors)
    }
    return (window.contentView.map(editors) ?? []).sorted {
      $0.convert(CGPoint.zero, to: nil).y > $1.convert(CGPoint.zero, to: nil).y
    }
  }

  /// 시트가 떠 있으면 시트가 받아요.
  func press(_ key: String) async throws {
    guard let event = event(key) else { return }
    NSApp.sendEvent(event)
    try await settle()
  }

  /// 시트가 떠 있으면 시트에서 눌러요.
  func click(_ point: CGPoint) async throws {
    let front = window.attachedSheet ?? window
    for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
      let event = NSEvent.mouseEvent(
        with: type,
        location: point,
        modifierFlags: [],
        timestamp: ProcessInfo.processInfo.systemUptime,
        windowNumber: front.windowNumber,
        context: nil,
        eventNumber: 0,
        clickCount: 1,
        pressure: 1,
      )
      if let event {
        front.sendEvent(event)
      }
    }
    try await settle()
  }

  /// 되묻는 창에서 이름이 같은 버튼을 눌러요.
  func answer(_ title: String) async throws {
    let panel = try #require(window.attachedSheet?.contentView)
    try #require(buttons(in: panel).first { $0.title == title }).performClick(nil)
    try await settle()
  }

  private func buttons(in view: NSView) -> [NSButton] {
    [view as? NSButton].compactMap(\.self) + view.subviews.flatMap(buttons)
  }

  /// 지금 누른 키예요.
  func event(
    _ key: String,
    _ modifiers: NSEvent.ModifierFlags = [],
    isRepeat: Bool = false,
  ) -> NSEvent? {
    let front = window.attachedSheet ?? window
    return NSEvent.keyEvent(
      with: .keyDown,
      location: .zero,
      modifierFlags: modifiers,
      timestamp: ProcessInfo.processInfo.systemUptime,
      windowNumber: front.windowNumber,
      context: nil,
      characters: key,
      charactersIgnoringModifiers: key,
      isARepeat: isRepeat,
      keyCode: 0,
    )
  }
}
