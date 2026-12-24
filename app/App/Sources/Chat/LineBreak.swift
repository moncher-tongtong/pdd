import SwiftUI

/// Return을 누르면 보내는 칸에서 커서가 있는 자리에 줄을 바꿔요.
@MainActor
enum LineBreak {
  static func insert() -> KeyPress.Result {
    #if os(macOS)
    guard let editor = NSApp.currentEvent?.window?.firstResponder as? NSTextView else {
      return .ignored
    }
    // 조합하던 글자를 먼저 확정해야 줄을 바꿀 때 사라지지 않아요.
    editor.inputContext?.discardMarkedText()
    editor.unmarkText()
    editor.insertNewlineIgnoringFieldEditor(nil)
    #else
    // 받을 곳을 정하지 않으면 지금 적고 있는 칸이 받아요.
    UIApplication.shared.sendAction(
      #selector((any UIKeyInput).insertText(_:)),
      to: nil,
      from: "\n",
      for: nil,
    )
    #endif
    return .handled
  }
}
