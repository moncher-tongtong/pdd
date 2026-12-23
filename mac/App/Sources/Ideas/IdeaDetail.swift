import PDDApi
import SwiftUI

struct IdeaDetail: View {
  let idea: Idea
  let workspace: Workspace

  var body: some View {
    ComingPane(title: idea.label)
  }
}
