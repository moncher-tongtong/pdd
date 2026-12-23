import SwiftUI

struct ComposeSheet: View {
  let composing: Composing
  let workspace: Workspace

  var body: some View {
    ComingPane(title: "만들기").frame(width: 750, height: 292)
  }
}
