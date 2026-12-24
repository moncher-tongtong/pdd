import PDDApi
import SwiftUI

/// 규칙이 지켜지는지예요. 색을 구분하지 못해도 읽을 수 있게 상태마다 모양이 달라요.
struct RuleGlyph: View {
  let state: RuleState
  var font: Font = .callout

  private var symbol: String {
    switch state {
    case .fail: "xmark.circle.fill"
    case .unknown: "questionmark.circle"
    case .none: "circle.dashed"
    case .pass: "checkmark.circle.fill"
    case .screen: "eye"
    }
  }

  private var color: Color {
    switch state {
    case .fail: Theme.returned
    case .unknown: Theme.waiting
    case .none: .secondary
    case .pass: Theme.passed
    case .screen: Theme.accent
    }
  }

  var body: some View {
    Image(systemName: symbol)
      .font(font)
      .foregroundStyle(color)
      .accessibilityLabel(state.label)
      // 체크 모양 심볼은 저절로 "선택됨"으로 읽혀요.
      .accessibilityRemoveTraits(.isSelected)
      .help(state.label)
  }
}
