import PDDServerApi
@testable import PDD

extension Directory {
  static func fixture(
    _ projects: [Components.Schemas.ProjectDto],
    guest: Bool = false,
    only: String? = nil,
  ) -> Self {
    .init(workspaces: [.fixture(projects, guest: guest)], only: only)
  }

  /// 서버를 띄운 사람이 보는, 이름을 정한 조직이에요. 워크스페이스를 만들고, 프로젝트를 옮기고, 보관한 것을 되살릴 수 있어요.
  static var organized: Self {
    .init(
      organization: .init(value1: .init(id: "maker", title: "동네에서 쓰는 앱을 함께 만드는 사람들의 조직")),
      newWorkspace: .init(value1: .init(asksOrganization: false)),
      workspaces: [
        .fixture(
          [.fixture(destinations: [.init(id: "b", title: "연구소")])],
          archived: [.init(name: "처음에 만들다가 그만두고 치워 둔 동네 카페의 주문 앱", id: "old")],
        ),
        .fixture(
          id: "b",
          title: "연구소",
          archived: [.init(name: "연구소에서 하나만 만들어 쓰다가 보관한 재고 정리 앱", id: "stock")],
        ),
      ],
    )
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
    browsable: Bool = false,
    archived: [Components.Schemas.ArchivedProjectDto] = [],
    guest: Bool = false,
    opensFolders: Bool = true,
  ) -> Self {
    .init(
      id: id,
      title: title,
      showsProjects: projects.count > 1,
      projects: projects,
      browsable: browsable || !archived.isEmpty,
      archived: archived,
      guest: guest,
      opensFolders: opensFolders,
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
    ], browsable: true)
  }
}

extension Components.Schemas.ProjectDto {
  static func fixture(
    id: String = FakeServer.project,
    name: String = "Shop",
    destinations: [Components.Schemas.DestinationDto] = [],
    muted: Bool = false,
    problem: String? = nil,
  ) -> Self {
    .init(
      name: name,
      _private: true,
      id: id,
      archivable: true,
      destinations: destinations,
      muted: muted,
      problem: problem,
    )
  }
}
