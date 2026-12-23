import SwiftUI

/// 메뉴 막대의 "이동" 메뉴예요. 화면을 바꾸거나 찾아요.
struct GoMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace

  var body: some Commands {
    CommandMenu("이동") {
      Button("찾기") { workspace?.showsCommands.toggle() }
        .keyboardShortcut("k")
        .disabled(workspace == nil)
      Divider()
      Button("뒤로") { workspace?.goBack() }
        .keyboardShortcut("[")
        .disabled(workspace?.trail.canGoBack != true)
      Button("앞으로") { workspace?.goForward() }
        .keyboardShortcut("]")
        .disabled(workspace?.trail.canGoForward != true)
      Divider()
      ForEach(Page.numbered, id: \.page) { page, number in
        Button(page.title) { workspace?.go(to: page) }
          .keyboardShortcut(KeyEquivalent(number))
          .disabled(workspace == nil)
      }
    }
  }
}
