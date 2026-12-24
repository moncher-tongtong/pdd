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

  /// 이름이 모두 한 줄을 넘는 워크스페이스 둘이에요.
  static var crowded: Self {
    .init(workspaces: [.crowded, .fixture(
      id: "b",
      title: "다른 사람들과 함께 쓰려고 만들면서 무엇을 하는 곳인지 이름에 모두 적어 둔 워크스페이스",
      [.fixture(id: "docs", name: "Docs")],
    )])
  }
}

extension Components.Schemas.WorkspaceDto {
  static func fixture(
    id: String = "a",
    title: String = "민지의 워크스페이스",
    _ projects: [Components.Schemas.ProjectDto] = [],
    open: Double = 0,
    guest: Bool = false,
  ) -> Self {
    .init(
      id: id,
      title: title,
      showsProjects: projects.count > 1,
      projects: projects,
      open: open,
      archived: [],
      guest: guest,
    )
  }

  /// `Directory.crowded`의 첫 워크스페이스예요.
  static var crowded: Self {
    .fixture(title: "처음 만들면서 누구와 무엇을 하는 곳인지 이름에 빠짐없이 모두 적어 둔 우리의 워크스페이스", [
      .fixture(name: "동네에서 가까운 가게를 찾고 문을 여는 시간과 쉬는 날까지 빠짐없이 알려 주려고 우리가 만든 첫 번째 앱"),
      .fixture(
        id: "cafe",
        name: "동네에서 가까운 카페를 찾고 빈자리가 있는지까지 알려 주려고 우리가 만든 두 번째 앱",
        problem: "폴더가 없어요.",
      ),
    ], open: 1)
  }
}

extension Components.Schemas.ProjectDto {
  static func fixture(
    id: String = FakeServer.project,
    name: String = "Shop",
    muted: Bool = false,
    problem: String? = nil,
  ) -> Self {
    .init(
      name: name,
      _private: true,
      id: id,
      archivable: true,
      destinations: [],
      muted: muted,
      problem: problem,
    )
  }
}
