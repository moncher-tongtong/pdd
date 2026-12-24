import PDDServerApi
@testable import PDD

extension Directory {
  static func fixture(
    _ projects: [Components.Schemas.ProjectDto],
    open: Double = 0,
    guest: Bool = false,
    only: String? = nil,
  ) -> Self {
    .init(workspaces: [.fixture(projects, open: open, guest: guest)], only: only)
  }
}

extension Components.Schemas.WorkspaceDto {
  static func fixture(
    _ projects: [Components.Schemas.ProjectDto] = [],
    open: Double = 0,
    guest: Bool = false,
  ) -> Self {
    .init(id: "a", title: "민지의 워크스페이스", projects: projects, open: open, guest: guest)
  }
}

extension Components.Schemas.ProjectDto {
  static func fixture(
    id: String = "shop",
    name: String = "Shop",
    problem: String? = nil,
  ) -> Self {
    .init(name: name, _private: true, id: id, problem: problem)
  }
}
