import PDDApi
import SwiftUI

/// 선의 이름이에요. 규칙이 걸려 있으면 그 상태를 옆에 보여 줘요.
struct BondTag: View {
  let bond: BondLine
  let isFaded: Bool

  var body: some View {
    if let tag = bond.tag?.value1 {
      HStack(spacing: 3) {
        Text(LinkSort(bond.kind.value1).label).foregroundStyle(.secondary)
        if let state = bond.state?.value1 {
          RuleGlyph(state: state, font: .cardState)
        }
      }
      .font(.cardNote)
      .opacity(isFaded ? 0.35 : 1)
      .fixedSize()
      .padding(.horizontal, 4)
      .background(Theme.surface)
      .placed(at: tag)
      .allowsHitTesting(false)
      .accessibilityHidden(true)
    }
  }
}
