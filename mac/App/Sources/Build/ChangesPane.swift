import SwiftUI

struct ChangesPane: View {
  let request: Request
  let workspace: Workspace

  var body: some View {
    ComingPane(title: "변경")
  }
}
