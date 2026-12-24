import SwiftUI

extension FocusedValues {
  /// 앞에 있는 창의 명령 메뉴가 떠 있는지예요. 떠 있는 동안에는 `Workspace`가 없어서, 닫을 수 있게 따로 알려요.
  @Entry var showsCommands: Binding<Bool>?
}

/// 메뉴 막대의 "이동" 메뉴예요. 화면을 바꾸거나 찾아요.
struct GoMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace
  @FocusedBinding(\.showsCommands) private var showsCommands

  var body: some Commands {
    CommandMenu("이동") {
      Button("찾기") { showsCommands?.toggle() }
        .keyboardShortcut("k")
        .disabled(showsCommands == nil)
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
