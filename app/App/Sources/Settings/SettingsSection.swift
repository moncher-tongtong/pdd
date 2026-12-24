import PDDServerApi

/// 설정에서 고르는 묶음이에요.
enum SettingsSection: String {
  case account
  case appearance
  case notices
  case project
  case people
  case roles
  case deciders
  case agent
  case workspace
  case members
  case organization
  case everyone
  case nearby

  /// 왼쪽 목록에 나누어 보여 줄 차례예요. 손님은 워크스페이스에 없어서 그 묶음이 없고, 조직은 다룰 수 있는 사람에게만 있고, 다른 기기에 열지는 앱이 띄운 서버에서만 골라요.
  static func groups(
    of project: String,
    in directory: Directory,
    isHost: Bool,
  ) -> [(title: String, sections: [Self])] {
    var groups: [(title: String, sections: [Self])] = [
      ("나", [.account, .appearance, .notices]),
      (
        directory.project(project)?.name ?? "",
        [.project, .people, .roles, .deciders, .agent],
      ),
    ]
    if let workspace = directory.workspace(of: project), !workspace.guest {
      groups.append((workspace.title, [.workspace, .members]))
    }
    if let organization = directory.organization?.value1, organization.id != nil {
      groups.append((organization.title, [.organization, .everyone]))
    }
    if isHost {
      groups.append(("이 Mac", [.nearby]))
    }
    return groups
  }

  var title: String {
    switch self {
    case .account: "내 계정"
    case .appearance: "모양"
    case .notices: "알림"
    case .project: "프로젝트"
    case .people: "사람"
    case .roles: "역할"
    case .deciders: "누가 결정하나요"
    case .agent: "에이전트"
    case .workspace: "워크스페이스"
    case .members: "구성원"
    case .organization: "조직"
    case .everyone: "모든 사람"
    case .nearby: "다른 기기"
    }
  }

  var symbol: String {
    switch self {
    case .account: "person.crop.circle"
    case .appearance: "circle.lefthalf.filled"
    case .notices: "bell"
    case .project: "folder"
    case .people: "person.2"
    case .roles: "tag"
    case .deciders: "checkmark.seal"
    case .agent: "sparkles"
    case .workspace: "square.stack"
    case .members: "person.text.rectangle"
    case .organization: "building.2"
    case .everyone: "person.2.crop.square.stack"
    case .nearby: "macbook.and.iphone"
    }
  }
}
