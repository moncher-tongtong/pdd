import PDDServerApi
@testable import PDD

extension Workspace {
  static func fixture(
    people: [WorkspacePerson] = [],
    projects: [WorkspaceProject] = [],
  ) -> Self {
    .init(id: "a", title: "민지의 워크스페이스", me: "a", people: people, projects: projects)
  }

  /// 관리자와 초대한 손님이 있고, 들어간 것과 들어갈 수 있는 프로젝트가 있어요.
  static let crowded: Self = .fixture(
    people: [
      .init(
        id: "a",
        name: "민지",
        email: "minji@example.com",
        opened: true,
        rank: .init(value1: .manager),
        projects: ["Shop", "Cafe"],
        kept: "서버를 띄운 사람은 언제나 관리자예요.",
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
        email: "jimin.with.a.long.address@example.com",
        opened: true,
        blocked: "비밀번호는 서버를 띄운 사람만 다시 정하게 해 줄 수 있어요.",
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
