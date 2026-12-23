import PDDApi
import SwiftUI

/// 에이전트가 만들면서 한 일을 차례로 봐요. 맨 아래를 보고 있으면 새로 한 일을 따라 내려가요.
struct StepsPane: View {
  let request: Request
  let workspace: Workspace
  @State private var steps: Feed<[BuildStep]>
  @State private var build: Feed<RequestBuild>

  init(request: Request, workspace: Workspace) {
    self.request = request
    self.workspace = workspace
    let server = workspace.server
    let id = request.id
    _build = State(initialValue: .build(of: id, on: server))
    _steps = State(initialValue: Feed([.build]) {
      try await server.client.getBuildSteps(path: .init(id: id)).ok.body.json.enumerated()
        .map { BuildStep($1, id: $0) }
    })
  }

  var body: some View {
    Group {
      if let steps = steps.value, let build = build.value {
        if steps.isEmpty, build.doing == nil {
          ContentUnavailableView {
            Text("아직 만들지 않았어요")
          } description: {
            if let note = request.note?.value1 {
              RequestNote(note: note)
            } else {
              Text("만들기를 누르면 에이전트가 한 일이 여기에 차례로 나와요.")
            }
          }
        } else {
          StepsTimeline(request: request, steps: steps, build: build, workspace: workspace)
        }
      } else {
        FeedNotice(problem: steps.problem ?? build.problem)
      }
    }
    .task { await steps.follow(workspace.live) }
    .task { await build.follow(workspace.live) }
  }
}
