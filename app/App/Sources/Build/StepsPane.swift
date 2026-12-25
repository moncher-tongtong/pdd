import PDDApi
import SwiftUI

/// 에이전트가 만들면서 한 일을 차례로 봐요. 맨 아래를 보고 있으면 새로 한 일을 따라 내려가요.
struct StepsPane: View {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk
  let build: Feed<RequestBuild>
  @State private var steps: Feed<[BuildStep]>

  init(request: Request, window: WindowDesk, project: ProjectDesk) {
    self.request = request
    self.window = window
    self.project = project
    let client = project.client
    let id = request.id
    build = project.requestDesk.build(of: id).build
    _steps = State(initialValue: Feed([.build]) {
      try await client.getBuildSteps(path: .init(id: id)).ok.body.json.enumerated()
        .map { BuildStep($1, id: $0) }
    })
  }

  var body: some View {
    Group {
      if let steps = steps.value, let build = build.value {
        if steps.isEmpty, build.doing == nil {
          ContentUnavailableView {
            Text("아직 구현을 시작하지 않았어요")
          } description: {
            if let note = request.note?.value1 {
              RequestNote(note: note)
            } else {
              Text("‘구현 시작’을 누르면 AI가 한 일이 여기에 차례로 나와요.")
            }
          }
        } else {
          StepsTimeline(request: request, steps: steps, build: build, window: window)
        }
      } else {
        FeedNotice(problem: steps.problem ?? build.problem)
      }
    }
    .task { await steps.follow(project.live) }
  }
}
