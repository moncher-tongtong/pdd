import PDDApi
import SwiftUI

/// 맵에서 고른 자리에 붙은 아이디어와 바로 시작한 작업이에요. 여기서 새로 올리면 그 자리에 붙어요.
struct PlacePlans: View {
  let place: MapPlace?
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    // 목록이 늦게 와서 버튼이 밀리면 누르던 것이 빗나가요.
    if let place, let ideas = project.ideas.value, let requests = project.requests.value {
      let plans = Plans(at: place, ideas: ideas, requests: requests)
      PlanList(title: "아이디어", add: "아이디어 올리기") {
        window.composing = Composing(kind: .idea, place: place)
      } content: {
        ForEach(plans.ideas) { idea in
          PlanRow(title: idea.label, status: StatusGlyph(idea.stage.value1)) {
            window.open(idea.id, on: .ideas)
          }
        }
      }
      PlanList(title: "작업", add: "작업 바로 시작") {
        window.composing = Composing(kind: .work, place: place)
      } content: {
        ForEach(plans.works) { request in
          PlanRow(title: request.label, status: StatusGlyph(request.phase.value1)) {
            window.open(request.id, on: .requests)
          }
        }
      }
    }
  }
}
