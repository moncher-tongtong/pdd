import SwiftUI

struct ChatPane: View {
  let requestId: String
  let workspace: Workspace

  var body: some View {
    ComingPane(title: "AI와 이야기")
  }
}
