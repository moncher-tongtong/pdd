import SwiftUI

/// 메뉴 막대의 "이동" 메뉴예요. 화면을 바꾸거나 찾아요.
struct GoMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace

  var body: some Commands {
    CommandMenu("이동") {
      Button("찾기") { workspace?.showsCommands.toggle() }
        .keyboardShortcut("k")
      Divider()
      Button(Page.decisions.title) { workspace?.page = .decisions }
        .keyboardShortcut("1")
      Button(Page.map.title) { workspace?.page = .map }
        .keyboardShortcut("2")
    }
  }
}
