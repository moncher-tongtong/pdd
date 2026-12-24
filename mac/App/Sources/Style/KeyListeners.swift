import AppKit
import SwiftUI

/// 키를 듣는 뷰들이에요. 창 전체의 것에 먼저 묻고, 받지 않으면 나머지에 먼저 뜬 것부터 차례로 물어요.
@MainActor
final class KeyListeners: NSObject {
  private struct Entry {
    weak var listener: KeyListener.Listener?
  }

  private var entries: [Entry] = []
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

  func add(_ listener: KeyListener.Listener) {
    entries.removeAll { $0.listener == nil || $0.listener === listener }
    entries.insert(Entry(listener: listener), at: listener.isFirst ? 0 : entries.endIndex)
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
    return entries.compactMap(\.listener).filter { $0.window === window }
      .contains { $0.action?(key) == true }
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

  /// 한 글자 단축키로 들을 키예요. 글자를 적고 있거나 시트가 떠 있으면 없어요.
  @MainActor
  fileprivate var shortcut: KeyEquivalent? {
    guard
      let window,
      window.attachedSheet == nil,
      (window.firstResponder as? NSText)?.isEditable != true,
      modifierFlags.isDisjoint(with: [.command, .option, .control])
    else { return nil }
    return charactersIgnoringModifiers?.first.map { KeyEquivalent($0.latin) }
  }
}
