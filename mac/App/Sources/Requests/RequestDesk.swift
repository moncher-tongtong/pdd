import Observation

/// 연 요청에서 무엇을 보고 있는지예요. 다른 요청으로 옮겨 가도 보던 자리를 지켜요.
@MainActor
@Observable
final class RequestDesk {
  /// 본문에 보여 줄 것이에요.
  enum Section: CaseIterable {
    case prd
    case steps
    case changes

    /// 메뉴 막대에서 ⌥⌘과 함께 누르는 숫자예요.
    var number: Character {
      switch self {
      case .prd: "1"
      case .steps: "2"
      case .changes: "3"
      }
    }
  }

  var section: Section = .prd
  let panel: SidePanel = .init()
  /// 요청마다 고치고 있는 PRD예요.
  var edits: [String: PrdEditing] = [:]

  /// 고치는 양식이 지금 보이는지예요.
  func isEditing(_ id: String) -> Bool {
    section == .prd && edits[id] != nil
  }
}
