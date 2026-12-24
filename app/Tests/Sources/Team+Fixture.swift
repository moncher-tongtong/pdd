import PDDApi
@testable import PDD

extension Team {
  /// 내가 관리하는 팀이에요.
  static func fixture() -> Self {
    .init(roles: [], members: [], policies: [], ideaQuorum: 1, me: "minji", short: [])
  }
}

extension TeamPerson {
  /// `Team.fixture`의 나예요.
  static func fixture() -> Self {
    .init(id: "minji", name: "민지", roles: [], manages: true, opened: true, guest: false)
  }
}
