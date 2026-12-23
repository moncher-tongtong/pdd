import PDDApi
import SwiftUI

/// 안에 든 것을 감싸는 펼친 묶음이에요.
struct BoxFace: View {
  let box: Components.Schemas.MapBoxDto
  let isPicked: Bool

  var body: some View {
    let head = box.head.value1
    RoundedRectangle(cornerRadius: 14)
      .fill(Theme.hovered.opacity(0.5))
      .strokeBorder(isPicked ? Theme.accent : Theme.hairline, lineWidth: isPicked ? 2 : 1)
      .overlay(alignment: .topLeading) {
        HStack(spacing: 6) {
          Text(box.card.sort.value1.label).font(.subheadline).foregroundStyle(.secondary)
          Text(box.card.label).fontWeight(.medium).accessibilitySortPriority(1)
        }
        .fixedSize()
        .frame(height: head.height)
        .offset(x: head.x - box.card.x, y: head.y - box.card.y)
      }
      .contentShape(.rect(cornerRadius: 14))
  }
}
