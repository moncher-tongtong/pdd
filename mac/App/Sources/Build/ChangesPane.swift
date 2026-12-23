import PDDApi
import SwiftUI

/// 만들면서 바뀐 파일을 하나씩 읽어요.
struct ChangesPane: View {
  let workspace: Workspace
  @State private var files: Feed<[ChangedFile]>
  @State private var build: Feed<RequestBuild>

  init(request: Request, workspace: Workspace) {
    self.workspace = workspace
    let server = workspace.server
    let id = request.id
    _build = State(initialValue: .build(of: id, on: server))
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
            Button("구현 과정 보기") { workspace.requestDesk.section = .steps }
          }
        } else {
          ChangedFiles(files: files, build: build, workspace: workspace)
        }
      } else {
        FeedNotice(problem: files.problem ?? build.problem)
      }
    }
    .task { await files.follow(workspace.live) }
    .task { await build.follow(workspace.live) }
  }
}
