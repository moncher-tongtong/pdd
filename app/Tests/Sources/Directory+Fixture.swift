import PDDServerApi
@testable import PDD

extension Directory {
  static func fixture(_ projects: [Components.Schemas.ProjectDto], only: String? = nil) -> Self {
    .init(workspaces: [.init(id: "a", title: "민지의 워크스페이스", projects: projects)], only: only)
  }
}
