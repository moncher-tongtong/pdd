import PDDApi
import SwiftUI

/// 만들면서 바뀐 파일을 하나씩 읽어요.
struct ChangesPane: View {
  let window: WindowDesk
  let project: ProjectDesk
  let build: Feed<RequestBuild>
  @State private var changes: Feed<BuildChanges>

  init(request: Request, window: WindowDesk, project: ProjectDesk) {
    self.window = window
    self.project = project
    let client = project.client
    let id = request.id
    build = project.requestDesk.build(of: id).build
    _changes = State(initialValue: Feed([.build]) {
      try await BuildChanges(client.getBuildChanges(path: .init(id: id)).ok.body.json)
    })
  }

  var body: some View {
    Group {
      if let changes = changes.value, let build = build.value {
        if changes.files.isEmpty {
          ContentUnavailableView {
            Text("아직 바뀐 파일이 없어요")
          } description: {
            Text("구현한 코드가 검사를 통과하면 여기에서 볼 수 있어요.")
          } actions: {
            Button("구현 과정 보기") { project.requestDesk.section = .steps }
          }
        } else {
          ChangedFiles(changes: changes, build: build, window: window)
        }
      } else {
        FeedNotice(problem: changes.problem ?? build.problem)
      }
    }
    .task { await changes.follow(project.live) }
  }
}
