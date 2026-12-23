import SwiftUI

/// 볼 화면을 골라요. 내용보다 눈에 띄지 않게 흐리게 둬요.
struct Sidebar: View {
  let address: ServerAddress
  let desk: DecisionDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Button { desk.showsCommands = true } label: {
        HStack(spacing: 8) {
          Image(systemName: "magnifyingglass").frame(width: 16).accessibilityHidden(true)
          Text("찾기")
          Spacer()
          KeyHint(keys: "⌘K")
        }
        .foregroundStyle(.secondary)
      }
      .buttonStyle(.quietRow(isSelected: false))
      .padding(.bottom, 12)

      Text("만드는 일")
        .font(.subheadline)
        .foregroundStyle(.tertiary)
        .padding(.horizontal, 8)
        .padding(.bottom, 2)
      Button { desk.open(.mine) } label: {
        HStack(spacing: 8) {
          Image(systemName: "tray").frame(width: 16).foregroundStyle(.secondary)
            .accessibilityHidden(true)
          Text("결정할 일")
          Spacer()
          if desk.queue.mineCount > 0 {
            Text(desk.queue.mineCount, format: .number)
              .font(.callout)
              .foregroundStyle(.secondary)
              .monospacedDigit()
          }
        }
      }
      .buttonStyle(.quietRow(isSelected: true))
      Spacer()
      ConnectionStatus(
        address: address,
        isConnected: desk.queue.problem == nil && desk.queue.decisions != nil,
      )
    }
    .padding(10)
  }
}
