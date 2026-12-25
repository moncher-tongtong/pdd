import PDDServerApi
@testable import PDD

extension Workspace {
  static func fixture(
    people: [WorkspacePerson] = [],
    projects: [WorkspaceProject] = [],
  ) -> Self {
    .init(id: "a", name: "민지의 워크스페이스", me: "a", people: people, projects: projects)
  }

  /// 관리자와 초대한 손님이 있고, 들어간 것과 들어갈 수 있는 프로젝트가 있어요.
  static let crowded: Self = .fixture(
    people: [
      .init(
        id: "a",
        name: "민지",
        login: "minji",
        opened: true,
        rank: .init(value1: .manager),
        projects: ["Shop", "Cafe"],
        kept: "조직의 관리자라서 여기서 바꿀 수 없어요. 조직의 ‘모든 사람’에서 먼저 관리자 권한을 해제해 주세요.",
      ),
      .init(
        id: "b",
        name: "디자인을 맡은 하린",
        opened: false,
        invitedUntil: 0,
        rank: .init(value1: .guest),
        projects: ["Shop"],
      ),
      .init(
        id: "c",
        name: "지민",
        login: "jimin-with-a-long-github-login-name",
        opened: true,
        blocked: "이미 로그인한 사람이라 초대 코드가 필요 없어요.",
        suspended: true,
        rank: .init(value1: .member),
        projects: [],
      ),
    ],
    projects: [
      .init(id: "shop", name: "Shop", _private: true, managers: ["민지"], people: 2),
      .init(
        id: "cafe",
        name: "동네 카페의 주문 앱",
        _private: false,
        managers: [],
        people: 12,
        enters: .init(value1: .manager),
      ),
    ],
  )
}
