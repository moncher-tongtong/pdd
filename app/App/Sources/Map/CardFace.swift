import PDDApi
import SwiftUI

/// 맵의 노드 하나예요. 위에 종류와 상태를, 아래에 이름을 적어요. 우리가 만들지 않은 것은 점선으로 둘러요.
struct CardFace: View {
  let card: Card
  let isPicked: Bool
  let isLit: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 6) {
        Text(card.sort.value1.label)
        Text(card.note)
        Spacer(minLength: 0)
        if card._switch {
          Image(systemName: "switch.2")
            .accessibilityLabel("플래그로 켜고 끌 수 있어요")
            .help("플래그로 켜고 끌 수 있어요")
        }
        if let state = card.state?.value1 {
          RuleGlyph(state: state, font: .cardState)
        }
      }
      .font(.cardNote)
      .foregroundStyle(.secondary)
      Text(card.label).fontWeight(.medium).accessibilitySortPriority(1)
    }
    .lineLimit(1)
    .padding(.horizontal, 12)
    .frame(width: card.width, height: card.height, alignment: .leading)
    .background(Theme.raised, in: .rect(cornerRadius: 10))
    .overlay {
      RoundedRectangle(cornerRadius: 10).strokeBorder(
        isPicked || isLit ? Theme.accent : Theme.edge,
        style: StrokeStyle(
          lineWidth: isPicked ? 2 : 1,
          dash: card.sort.value1 == .external ? [4, 3] : [],
        ),
      )
    }
    .contentShape(.rect(cornerRadius: 10))
    .help(card.label)
  }
}
