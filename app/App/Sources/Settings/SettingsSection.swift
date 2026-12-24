/// 설정에서 고르는 묶음이에요.
enum SettingsSection: String {
  case account
  case appearance
  case notices
  case people
  case roles
  case deciders
  case agent
  case nearby

  /// 왼쪽 목록에 나누어 보여 줄 차례예요. 다른 기기에 열지는 앱이 띄운 서버에서만 골라요.
  static func groups(isHost: Bool) -> [(title: String, sections: [Self])] {
    [
      ("나", [.account, .appearance, .notices]),
      ("팀", [.people, .roles, .deciders, .agent]),
    ] + (isHost ? [("이 Mac", [.nearby])] : [])
  }

  var title: String {
    switch self {
    case .account: "내 계정"
    case .appearance: "모양"
    case .notices: "알림"
    case .people: "사람"
    case .roles: "역할"
    case .deciders: "누가 결정하나요"
    case .agent: "에이전트"
    case .nearby: "다른 기기"
    }
  }

  var symbol: String {
    switch self {
    case .account: "person.crop.circle"
    case .appearance: "circle.lefthalf.filled"
    case .notices: "bell"
    case .people: "person.2"
    case .roles: "tag"
    case .deciders: "checkmark.seal"
    case .agent: "sparkles"
    case .nearby: "macbook.and.iphone"
    }
  }
}
