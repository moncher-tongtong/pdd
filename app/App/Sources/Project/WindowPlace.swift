/// 창이 보는 자리예요. 프로젝트나, 들어간 프로젝트가 없는 워크스페이스를 봐요.
struct WindowPlace: Codable, Hashable {
  let project: String?
  let workspace: String?

  init(project: String) {
    self.project = project
    workspace = nil
  }

  init(workspace: String) {
    project = nil
    self.workspace = workspace
  }
}
