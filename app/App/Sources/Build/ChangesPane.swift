import PDDApi
import SwiftUI

/// 만들면서 바뀐 파일을 하나씩 읽어요.
struct ChangesPane: View {
  let window: WindowDesk
  let project: ProjectDesk
  let build: Feed<RequestBuild>
  @State private var files: Feed<[ChangedFile]>

  init(request: Request, window: WindowDesk, project: ProjectDesk) {
    self.window = window
    self.project = project
    let server = project.server
    let id = request.id
    build = project.requestDesk.build(of: id).build
    _files = State(initialValue: Feed([.build]) {
      try await server.client.getBuildChanges(path: .init(id: id)).ok.body.json
        .map(ChangedFile.init)
    })
  }

  var body: some View {
    Group {
      if let files = files.value, let build = build.value {
        if files.isEmpty {
          ContentUnavailableView {
            Text("아직 바뀐 파일이 없어요")
          } description: {
            Text("만든 것이 검사를 통과하면 여기에서 볼 수 있어요.")
          } actions: {
            Button("구현 과정 보기") { project.requestDesk.section = .steps }
          }
        } else {
          ChangedFiles(files: files, build: build, window: window)
        }
      } else {
        FeedNotice(problem: files.problem ?? build.problem)
      }
    }
    .task { await files.follow(project.live) }
  }
}
