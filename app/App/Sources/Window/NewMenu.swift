import SwiftUI

/// 메뉴 막대의 "파일" 메뉴에서 새로 올려요.
struct NewMenu: Commands {
  @FocusedValue(WindowDesk.self) private var window

  var body: some Commands {
    CommandGroup(before: .newItem) {
      Button("아이디어 올리기…") { window?.composing = Composing(kind: .idea) }
        .keyboardShortcut("n")
        .disabled(window == nil)
      Button("작업 바로 시작…") { window?.composing = Composing(kind: .work) }
        .keyboardShortcut("n", modifiers: [.option, .command])
        .disabled(window == nil)
      Divider()
    }
  }
}
