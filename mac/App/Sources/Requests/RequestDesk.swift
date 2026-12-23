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
  }

  /// 오른쪽에 펼쳐 둘 것이에요.
  enum Panel {
    case properties
    case chat
  }

  var section: Section = .prd
  private(set) var panel: Panel = .properties
  var showsPanel = true
  /// 요청마다 고치고 있는 PRD예요.
  var edits: [String: PrdEditing] = [:]

  /// 고치는 양식이 지금 보이는지예요.
  func isEditing(_ id: String) -> Bool {
    section == .prd && edits[id] != nil
  }

  func show(_ panel: Panel) {
    self.panel = panel
    showsPanel = true
  }

  /// 이미 펼쳐 둔 것을 다시 고르면 접어요.
  func toggle(_ panel: Panel) {
    if showsPanel, self.panel == panel {
      showsPanel = false
    } else {
      show(panel)
    }
  }
}
