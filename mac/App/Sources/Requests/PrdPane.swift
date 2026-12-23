import PDDApi
import SwiftUI

/// 요청의 PRD를 읽고, 같은 자리에서 고쳐요.
struct PrdPane: View {
  let request: Request
  let workspace: Workspace
  @State private var desk: PrdDesk

  init(request: Request, workspace: Workspace) {
    self.request = request
    self.workspace = workspace
    _desk = State(initialValue: PrdDesk(requestId: request.id, workspace: workspace))
  }

  var body: some View {
    Group {
      if let prd = desk.feed.value {
        ScrollView {
          VStack(alignment: .leading, spacing: 26) {
            PrdHeader(request: request, desk: desk, workspace: workspace)
            if let editing = desk.editing {
              PrdForm(editing: editing, desk: desk)
            } else {
              WaitingDecisions(requestId: request.id, workspace: workspace)
              PrdReader(prd: prd, request: request, desk: desk, workspace: workspace)
                .textSelection(.enabled)
            }
          }
          .frame(maxWidth: 680, alignment: .leading)
          .padding(.horizontal, 36)
          .padding(.vertical, 24)
          .frame(maxWidth: .infinity)
        }
        .safeAreaBar(edge: .bottom) {
          if desk.editing != nil {
            PrdSaveBar(desk: desk)
          }
        }
      } else {
        FeedNotice(problem: desk.feed.problem)
      }
    }
    .task { await desk.feed.follow(workspace.live) }
  }
}
