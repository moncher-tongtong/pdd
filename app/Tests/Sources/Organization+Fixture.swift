import PDDServerApi
@testable import PDD

extension Organization {
  static func fixture(_ people: [OrganizationPerson]) -> Self {
    .init(id: "maker", name: "메이커", me: "a", people: people)
  }

  /// 서버를 띄운 사람과, 두 워크스페이스에 걸쳐 있는 손님이 있어요.
  static let crowded: Self = .fixture([
    .init(
      id: "a",
      name: "민지",
      email: "minji@example.com",
      opened: true,
      workspaces: [
        .init(
          id: "a",
          title: "민지의 워크스페이스",
          rank: .init(value1: .manager),
          projects: ["Shop", "동네 카페의 주문 앱 (보관)"],
        )
      ],
      kept: "서버를 띄운 사람은 내보낼 수 없어요.",
    ),
    .init(
      id: "b",
      name: "디자인을 맡은 하린",
      email: "harin.with.a.long.address@example.com",
      opened: true,
      invitedUntil: 0,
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
