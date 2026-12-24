import Observation

/// 본문 오른쪽에 펼쳐 두는 것이에요. 다른 것으로 옮겨 가도 펼친 것을 지켜요.
@MainActor
@Observable
final class SidePanel {
  enum Kind {
    case properties
    case chat

    /// 메뉴 막대에서 ⌘과 함께 누르는 글자예요.
    var letter: Character {
      switch self {
      case .properties: "i"
      case .chat: "j"
      }
    }

    var keys: String {
      "⌘\(letter.uppercased())"
    }
  }

  private(set) var kind: Kind = .properties
  var isOpen = true

  func isShowing(_ kind: Kind) -> Bool {
    isOpen && self.kind == kind
  }

  func show(_ kind: Kind) {
    self.kind = kind
    isOpen = true
  }

  /// 이미 펼쳐 둔 것을 다시 고르면 접어요.
  func toggle(_ kind: Kind) {
    if isShowing(kind) {
      isOpen = false
    } else {
      show(kind)
    }
  }
}
