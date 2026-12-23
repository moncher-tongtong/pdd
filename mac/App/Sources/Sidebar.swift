import SwiftUI

/// 볼 화면을 골라요.
struct Sidebar: View {
  private enum Page {
    case decisions
  }

  let mineCount: Int
  @State private var page: Page? = .decisions

  var body: some View {
    List(selection: $page) {
      Section("만드는 일") {
        Label("결정할 일", systemImage: "tray")
          .badge(mineCount)
          .tag(Page.decisions)
      }
    }
  }
}
