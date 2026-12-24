import SwiftUI

/// 선의 종류를 설명해요.
struct LinkLegend: View {
  let sorts: [LinkSort]

  var body: some View {
    HStack(spacing: 14) {
      ForEach(sorts, id: \.self) { sort in
        HStack(spacing: 6) {
          LinkLine(
            sort: sort,
            points: [CGPoint(x: 0, y: 5), CGPoint(x: 28, y: 5)],
            color: .secondary,
          )
          .frame(width: 28, height: 10)
          .accessibilityHidden(true)
          Text(sort.label)
        }
      }
    }
    .font(.callout)
    .foregroundStyle(.secondary)
  }
}
