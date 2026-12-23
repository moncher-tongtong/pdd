import SwiftUI

/// 내 차례, 기다리는 중, 끝남 가운데 하나를 골라요.
struct TabPicker: View {
  let desk: DecisionDesk

  var body: some View {
    HStack(spacing: 6) {
      ForEach(DecisionDesk.Tab.allCases, id: \.self) { tab in
        Button { desk.open(tab) } label: {
          HStack(spacing: 5) {
            Text(tab.label)
            if desk.queue.decisions != nil {
              Text(desk.decisions(in: tab).count, format: .number)
                .foregroundStyle(.tertiary)
                .monospacedDigit()
            }
          }
          .font(.callout)
          .foregroundStyle(tab == desk.tab ? .primary : .secondary)
          .padding(.horizontal, 10)
          .padding(.vertical, 4)
          .background(tab == desk.tab ? Theme.selected : .clear, in: .capsule)
          .overlay { Capsule().strokeBorder(Theme.hairline) }
          .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(tab == desk.tab ? .isSelected : [])
      }
      Spacer()
    }
    .padding(.horizontal, 12)
    .padding(.vertical, 8)
  }
}
