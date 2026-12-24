import SwiftUI

/// 보던 자리로 돌아가요.
struct TrailButtons: ToolbarContent {
  let window: WindowDesk

  var body: some ToolbarContent {
    ToolbarItemGroup(placement: .navigation) {
      Button("뒤로", systemImage: "chevron.left") { window.goBack() }
        .disabled(!window.trail.canGoBack)
      Button("앞으로", systemImage: "chevron.right") { window.goForward() }
        .disabled(!window.trail.canGoForward)
    }
  }
}
