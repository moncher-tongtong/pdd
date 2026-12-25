import SwiftUI

/// 내 차례, 다른 사람 차례, 끝남 가운데 하나를 골라요.
struct TabPicker: View {
  let desk: DecisionDesk
  @Narrow private var isNarrow

  var body: some View {
    PillRow {
      ForEach(DecisionDesk.Tab.allCases, id: \.self) { tab in
        Button { desk.open(tab) } label: {
          HStack(spacing: 5) {
            Text(tab.label)
            if desk.queue.list.value != nil {
              Text(desk.decisions(in: tab).count, format: .number)
                .foregroundStyle(.secondary)
                .monospacedDigit()
            }
          }
        }
        .buttonStyle(.pill(isSelected: tab == desk.tab))
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, isNarrow ? 20 : 12)
    .padding(.vertical, 8)
  }
}
