import SwiftUI

/// 보던 자리로 돌아가요.
struct TrailButtons: ToolbarContent {
  let workspace: Workspace

  var body: some ToolbarContent {
    ToolbarItemGroup(placement: .navigation) {
      Button("뒤로", systemImage: "chevron.left") { workspace.goBack() }
        .disabled(!workspace.trail.canGoBack)
      Button("앞으로", systemImage: "chevron.right") { workspace.goForward() }
        .disabled(!workspace.trail.canGoForward)
    }
  }
}
