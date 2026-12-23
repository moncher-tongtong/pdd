import SwiftUI

/// PRD를 이루는 칸이에요. 읽을 때와 고칠 때 같은 이름과 그림을 써요.
enum PrdPart {
  case can
  case hypothesis
  case rules
  case screens
  case excluded
  case events
  case uncounted
  case decided
  case answered
  case left

  var title: String {
    switch self {
    case .can: "할 수 있게 되는 일"
    case .hypothesis: "가설"
    case .rules: "규칙"
    case .screens: "화면"
    case .excluded: "이번에 하지 않는 것"
    case .events: "셀 행동"
    case .uncounted: "셀 것이 없는 까닭"
    case .decided: "정한 것"
    case .answered: "결정할 일에서 정한 것"
    case .left: "더 정할 것"
    }
  }

  var symbol: String {
    switch self {
    case .can: "sparkles"
    case .hypothesis: "lightbulb"
    case .rules: "checklist"
    case .screens: "macwindow"
    case .excluded: "nosign"
    case .events,
         .uncounted: "chart.bar"
    case .decided: "checkmark.bubble"
    case .answered: "person.2"
    case .left: "questionmark.bubble"
    }
  }
}
