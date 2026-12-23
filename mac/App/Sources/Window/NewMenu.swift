import SwiftUI

/// 메뉴 막대의 "파일" 메뉴에서 새로 올려요.
struct NewMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace

  var body: some Commands {
    CommandGroup(before: .newItem) {
      Button("아이디어 올리기…") { workspace?.composing = Composing(kind: .idea) }
        .keyboardShortcut("n")
        .disabled(workspace == nil)
      Button("작업 바로 시작…") { workspace?.composing = Composing(kind: .work) }
        .keyboardShortcut("n", modifiers: [.option, .command])
        .disabled(workspace == nil)
      Divider()
    }
  }
}
