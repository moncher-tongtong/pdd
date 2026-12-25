import PDDServerApi
@testable import PDD

extension Organization {
  static func fixture(_ people: [OrganizationPerson]) -> Self {
    .init(
      id: "maker",
      name: "메이커",
      me: "a",
      roles: [
        .init(id: "ceo", label: "CEO"),
        .init(id: "cto", label: "CTO"),
        .init(id: "cfo", label: "CFO"),
      ],
      people: people,
    )
  }

  /// 하나뿐인 관리자와 이미 들어온 구성원, 두 워크스페이스에 초대했지만 아직 들어오지 않은 손님이 있어요.
  static let crowded: Self = .fixture([
    .init(
      id: "a",
      name: "민지",
      login: "minji",
      opened: true,
      manages: true,
      roles: ["ceo", "cto"],
      workspaces: [
        .init(
          id: "a",
          title: "민지의 워크스페이스",
          rank: .init(value1: .manager),
          projects: ["Shop", "동네 카페의 주문 앱 (보관)"],
        )
      ],
      kept: "조직을 관리할 수 있는 사람이 한 명뿐이라 바꿀 수 없어요. 다른 관리자가 로그인한 뒤에 바꿔 주세요.",
    ),
    .init(
      id: "c",
      name: "지민",
      login: "jimin-with-a-long-github-login-name",
      opened: true,
      blocked: "이미 로그인한 사람이라 초대 코드가 필요 없어요.",
      suspended: true,
      manages: false,
      roles: ["cfo"],
      workspaces: [.init(id: "b", title: "연구소", rank: .init(value1: .member), projects: [])],
    ),
    .init(
      id: "b",
      name: "디자인을 맡은 하린",
      opened: false,
      invitedUntil: 0,
      manages: false,
      roles: [],
      workspaces: [
        .init(
          id: "a",
          title: "처음 만들면서 누구와 무엇을 하는 곳인지 이름에 모두 적어 둔 워크스페이스",
          rank: .init(value1: .guest),
          projects: ["Shop"],
        ),
        .init(id: "b", title: "연구소", rank: .init(value1: .member), projects: []),
      ],
    ),
  ])
}
