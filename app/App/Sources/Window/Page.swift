/// 왼쪽에서 고르는 화면이에요.
enum Page: CaseIterable {
  case decisions
  case ideas
  case requests
  case release
  case features
  case map
  case settings

  /// 메뉴 막대에서 ⌘과 함께 누르는 숫자를 붙인 화면이에요. 설정은 ⌘,로 열어요.
  static let numbered: [(page: Page, number: Character)] = [
    (.decisions, "1"),
    (.ideas, "2"),
    (.requests, "3"),
    (.features, "4"),
    (.map, "5"),
    (.release, "6"),
  ]

  /// 프로젝트마다 따로 있는 화면인지예요.
  var isInProject: Bool {
    self != .decisions && self != .settings
  }

  var title: String {
    switch self {
    case .decisions: "결정할 일"
    case .ideas: "아이디어"
    case .requests: "PRD"
    case .release: "배포"
    case .features: "기능"
    case .map: "기능 맵"
    case .settings: "설정"
    }
  }

  var symbol: String {
    switch self {
    case .decisions: "tray"
    case .ideas: "lightbulb"
    case .requests: "doc.text"
    case .release: "paperplane"
    case .features: "square.stack.3d.up"
    case .map: "point.3.connected.trianglepath.dotted"
    case .settings: "gearshape"
    }
  }

  /// `G`를 누른 다음에 누르는 글자예요.
  var letter: Character {
    switch self {
    case .decisions: "d"
    case .ideas: "i"
    case .requests: "p"
    case .release: "r"
    case .features: "f"
    case .map: "m"
    case .settings: "s"
    }
  }
}
