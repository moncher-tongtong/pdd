import SwiftUI

/// 칸의 이름과 그림이에요.
struct PrdHeading: View {
  let part: PrdPart

  var body: some View {
    HStack(spacing: 8) {
      Image(systemName: part.symbol).glyphColumn(width: 18).accessibilityHidden(true)
      Text(part.title)
    }
    .font(.callout.weight(.medium))
    .foregroundStyle(.secondary)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(.isHeader)
  }
}
