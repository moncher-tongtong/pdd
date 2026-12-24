import PDDApi
import SwiftUI

/// 요청의 PRD를 읽고, 같은 자리에서 고쳐요.
struct PrdPane: View {
  let request: Request
  let workspace: Workspace
  @Low private var isLow

  var body: some View {
    let desk = workspace.requestDesk.prd(of: request.id)
    if let prd = desk.feed.value {
      FieldScroll {
        VStack(alignment: .leading, spacing: 26) {
          PrdHeader(request: request, desk: desk, workspace: workspace)
          if let editing = desk.editing {
            PrdForm(editing: editing, desk: desk)
            // 낮은 화면에서는 자판과 막대가 적는 칸을 다 가려서 양식 끝에 둬요.
            if isLow {
              PrdSaveBar(desk: desk)
            }
          } else {
            WaitingDecisions(requestId: request.id, workspace: workspace)
            PrdReader(prd: prd, request: request, desk: desk, workspace: workspace)
              .textSelection(.enabled)
          }
        }
        .readingColumn()
      }
      .safeAreaBar(edge: .bottom) {
        if desk.editing != nil, !isLow {
          PrdSaveBar(desk: desk)
        }
      }
    } else {
      FeedNotice(problem: desk.feed.problem)
    }
  }
}
