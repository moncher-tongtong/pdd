import PDDServerApi

/// 설정에서 고르는 묶음이에요.
enum SettingsSection: Hashable, Identifiable {
  case account
  case appearance
  case notices
  /// 이 Mac에 이은 폴더예요. 폴더를 열 수 없는 기기에는 없어요.
  case mac
  case project
  case people
  case roles
  case deciders
  case agent
  case release
  case workspace
  case members
  /// 관리하는 조직이 여럿일 수 있어서 그 조직의 id를 들고 있어요.
  case organization(String)
  case everyone(String)

  /// 창이 보는 자리에 적어 두는 이름이에요.
  var id: String {
    switch self {
    case .organization(let id): "organization \(id)"
    case .everyone(let id): "everyone \(id)"
    default: "\(self)"
    }
  }

  /// 왼쪽 목록에 나누어 보여 줄 차례예요. 들어간 프로젝트가 없는 워크스페이스에서 열면 프로젝트의 묶음이 없어요. 손님은 워크스페이스에 없어서 그 묶음이 없고, 조직은 관리하는 것만 있어요.
  static func groups(
    at place: WindowPlace,
    in directory: Directory,
  ) -> [(title: String, sections: [Self])] {
    var groups: [(title: String, sections: [Self])] = [
      ("나", [.account, .appearance, .notices] + (Device.opensFolders ? [.mac] : []))
    ]
    if let project = place.project {
      groups.append((
        directory.project(project)?.name ?? "",
        [.project, .people, .roles, .deciders, .agent, .release],
      ))
    }
    if let workspace = directory.workspace(at: place), !workspace.guest {
      groups.append(("워크스페이스 · \(workspace.title)", [.workspace, .members]))
    }
    groups += directory.organizations.filter(\.manages).map {
      ("조직 · \($0.title)", [.organization($0.id), .everyone($0.id)])
    }
    return groups
  }

  var title: String {
    switch self {
    case .account: "내 계정"
    case .appearance: "화면 모드"
    case .notices: "알림"
    case .mac: "이 Mac"
    case .project: "프로젝트"
    case .people: "사람"
    case .roles: "역할"
    case .deciders: "누가 결정하나요"
    case .agent: "에이전트"
    case .release: "배포"
    case .workspace: "워크스페이스"
    case .members: "구성원"
    case .organization: "조직"
    case .everyone: "모든 사람"
    }
  }

  var symbol: String {
    switch self {
    case .account: "person.crop.circle"
    case .appearance: "circle.lefthalf.filled"
    case .notices: "bell"
    case .mac: "desktopcomputer"
    case .project: "folder"
    case .people: "person.2"
    case .roles: "tag"
    case .deciders: "checkmark.seal"
    case .agent: "sparkles"
    case .release: "paperplane"
    case .workspace: "square.stack"
    case .members: "person.text.rectangle"
    case .organization: "building.2"
    case .everyone: "person.2.crop.square.stack"
    }
  }
}
