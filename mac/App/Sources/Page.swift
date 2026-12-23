/// 왼쪽에서 고르는 화면이에요.
enum Page: CaseIterable {
  case decisions
  case map

  var title: String {
    switch self {
    case .decisions: "결정할 일"
    case .map: "기능 맵"
    }
  }

  var symbol: String {
    switch self {
    case .decisions: "tray"
    case .map: "point.3.connected.trianglepath.dotted"
    }
  }
}
