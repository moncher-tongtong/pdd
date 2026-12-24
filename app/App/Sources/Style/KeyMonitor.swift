#if os(macOS)
import AppKit
import SwiftUI

/// 앱의 모든 창에서 누른 키를 한 번만 들어요. 뷰마다 따로 들으면 AppKit이 누구를 먼저 부를지 정해져 있지 않아요.
@MainActor
final class KeyMonitor: NSObject {
  static let app: KeyMonitor = {
    let monitor = KeyMonitor()
    NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
      monitor.handle(event) ? nil : event
    }
    return monitor
  }()

  var listeners: KeyListeners = .init()
  /// 시트가 마지막으로 다 닫힌 때예요.
  private var sheetEndedAt: TimeInterval = 0

  override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(sheetEnded),
      name: NSWindow.didEndSheetNotification,
      object: nil,
    )
  }

  /// 받은 뷰가 있거나 버릴 키면 참이에요.
  func handle(_ event: NSEvent) -> Bool {
    if event.isSubmit {
      // 올린 뒤에도 누르고 있거나 만들기 창이 닫히는 동안 또 누른 것은 뒤에 있던 결정에 시킨 것이 아니에요.
      if event.isARepeat || event.timestamp < sheetEndedAt {
        return true
      }
      event.acceptComposition()
    }
    guard let window = event.window, let key = event.shortcut else { return false }
    return listeners.hear(key, in: window)
  }

  @objc
  private func sheetEnded() {
    sheetEndedAt = ProcessInfo.processInfo.systemUptime
  }
}

extension NSEvent {
  fileprivate var isSubmit: Bool {
    modifierFlags.contains(.command) && charactersIgnoringModifiers == "\r"
  }

  /// 조합하던 글자를 확정해요. 그대로 두면 보내는 글에서 마지막 글자가 빠져요.
  @MainActor
  fileprivate func acceptComposition() {
    guard let text = window?.firstResponder as? NSTextView, text.hasMarkedText() else { return }
    text.inputContext?.discardMarkedText()
    text.unmarkText()
  }

  /// 한 글자 단축키로 들을 키예요. 글자를 적고 있으면 없어요.
  @MainActor
  fileprivate var shortcut: KeyEquivalent? {
    guard
      (window?.firstResponder as? NSText)?.isEditable != true,
      modifierFlags.isDisjoint(with: [.command, .option, .control])
    else { return nil }
    return charactersIgnoringModifiers?.first.map { KeyEquivalent($0.latin) }
  }
}
#endif
