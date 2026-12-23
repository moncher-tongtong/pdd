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
                .foregroundStyle(.secondary)
                .monospacedDigit()
            }
          }
        }
        .buttonStyle(.pill(isSelected: tab == desk.tab))
      }
      Spacer()
    }
    .padding(.horizontal, 12)
    .padding(.vertical, 8)
  }
}
