import PDDServerApi
@testable import PDD

extension Directory {
  /// 관리하지 않는 조직 하나에 있어요.
  init(workspaces: [Components.Schemas.WorkspaceDto], only: String? = nil) {
    self.init(organizations: [.fixture(workspaces: workspaces)], only: only)
  }

  static func fixture(
    _ projects: [Components.Schemas.ProjectDto],
    guest: Bool = false,
    only: String? = nil,
  ) -> Self {
    .init(workspaces: [.fixture(projects, guest: guest)], only: only)
  }

  /// 조직의 관리자가 봐요. 워크스페이스를 만들고, 프로젝트를 옮기고, 보관한 것을 되살릴 수 있어요.
  static var organized: Self {
    .init(organizations: [.fixture(
      title: "동네에서 쓰는 앱을 함께 만드는 사람들의 조직",
      manages: true,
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
    )])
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

extension DirectoryOrganization {
  static func fixture(
    id: String = "maker",
    title: String = "메이커",
    manages: Bool = false,
    workspaces: [Components.Schemas.WorkspaceDto],
    problem: String? = nil,
  ) -> Self {
    .init(id: id, title: title, manages: manages, workspaces: workspaces, problem: problem)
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
  ) -> Self {
    .init(
      id: id,
      title: title,
      showsProjects: projects.count > 1,
      projects: projects,
      browsable: browsable || !archived.isEmpty,
      archived: archived,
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
        mac: .fixture(name: "작업실에서 언제나 켜 두고 여러 앱을 함께 만드는 우리의 두 번째 Mac", online: false),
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
    mac: Components.Schemas.ProjectMacDto? = .fixture(),
    individual: Bool = false,
    myMac: Components.Schemas.ProjectMacDto? = nil,
    mapSync: Components.Schemas.MapSyncDto = .init(syncedAt: 0),
  ) -> Self {
    .init(
      name: name,
      _private: true,
      id: id,
      archivable: true,
      linkable: true,
      destinations: destinations,
      muted: muted,
      mac: mac.map(Components.Schemas.ProjectDto.MacPayload.init),
      individual: individual,
      myMac: (individual ? myMac : mac).map(Components.Schemas.ProjectDto.MyMacPayload.init),
      mapSync: .init(value1: mapSync),
    )
  }
}

extension Components.Schemas.ProjectMacDto {
  /// 켜져 있는 내 Mac이에요.
  static func fixture(
    id: String = "mac",
    name: String = "작업실 Mac",
    mine: Bool = true,
    online: Bool = true,
    problem: String? = nil,
  ) -> Self {
    .init(
      id: id,
      name: name,
      owner: mine ? "민지" : "하린",
      mine: mine,
      online: online,
      problem: problem,
    )
  }
}

extension Components.Schemas.MapSyncDto {
  /// 앱은 GitHub에 있지만 CI가 맵을 보낸 적이 없어요.
  static let unlinked: Self = .init(
    problem: "기능 맵을 업데이트할 CI가 연결되어 있지 않아요.",
    workflow: .init(value1: .init(path: ".github/workflows/nod-map.yml", text: "name: nod-map")),
  )
}
