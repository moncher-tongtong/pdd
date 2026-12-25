import PDDApi
import SwiftUI

/// 요청의 PRD를 읽고, 같은 자리에서 고쳐요.
struct PrdPane: View {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk
  @Low private var isLow

  var body: some View {
    let desk = project.requestDesk.prd(of: request.id)
    if let prd = desk.feed.value {
      FieldScroll {
        VStack(alignment: .leading, spacing: 26) {
          PrdHeader(request: request, desk: desk, window: window)
          if let editing = desk.editing {
            PrdForm(editing: editing, desk: desk)
            // 낮은 화면에서는 자판과 막대가 적는 칸을 다 가려서 양식 끝에 둬요.
            if isLow {
              PrdSaveBar(desk: desk)
            }
          } else {
            WaitingDecisions(decisions: desk.decisions.value ?? [], window: window)
            PrdReader(prd: prd, request: request, desk: desk, project: project)
              .textSelection(.enabled)
            RequestRecords(records: desk.records.value ?? [])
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
