import SwiftUI

/// 어느 화면에서나 듣는 한 글자 단축키예요. `C`는 만들고, `G` 다음의 글자는 화면을 바꿔요.
struct WindowKeys: ViewModifier {
  let workspace: Workspace
  @State private var awaitsPage = false

  func body(content: Content) -> some View {
    content
      .onKey { key in
        if awaitsPage {
          awaitsPage = false
          guard let page = Page.allCases.first(where: { $0.letter == key.character }) else {
            return false
          }
          workspace.go(to: page)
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
