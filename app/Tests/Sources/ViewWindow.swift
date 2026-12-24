import AppKit
import SwiftUI

/// 화면에 내놓지 않는 창에 뷰를 띄우고, 앱이 받는 것처럼 키를 눌러요.
@MainActor
struct ViewWindow {
  let window: NSWindow

  init(_ view: some View) async throws {
    window = NSWindow(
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
