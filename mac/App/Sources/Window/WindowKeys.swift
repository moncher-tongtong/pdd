import SwiftUI

/// 어느 화면에서나 듣는 한 글자 단축키예요. `C`는 만들고, `G` 다음의 글자는 화면을 바꿔요. 갈 곳이 없는 글자여도 화면의 단축키로 넘기지 않아요.
struct WindowKeys: ViewModifier {
  let workspace: Workspace
  @State private var awaitsPage = false

  func body(content: Content) -> some View {
    content
      .onKey(isFirst: true) { key in
        if awaitsPage {
          awaitsPage = false
          if let page = Page.allCases.first(where: { $0.letter == key.character }) {
            workspace.go(to: page)
          }
          return true
        }
        switch key {
        case "g":
          awaitsPage = true
          return true

        case "c":
          workspace.composing = Composing(kind: .idea)
          return true

        default:
          return false
        }
      }
      .task(id: awaitsPage) {
        guard awaitsPage else { return }
        do { try await Task.sleep(for: .seconds(1.5)) } catch { return }
        awaitsPage = false
      }
  }
}
