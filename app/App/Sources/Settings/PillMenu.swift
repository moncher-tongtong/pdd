import SwiftUI

/// 누르면 고를 것이 뜨는 알약이에요.
struct PillMenu<Items: View>: View {
  let title: String
  @ContentBuilder let items: Items

  var body: some View {
    Menu { items } label: {
      HStack(spacing: 5) {
        Text(title)
        Image(systemName: "chevron.down")
          .font(.caption2.weight(.semibold))
          .foregroundStyle(.tertiary)
          .accessibilityHidden(true)
      }
    }
    .menuStyle(.button)
    .menuIndicator(.hidden)
    .buttonStyle(.pill(isSelected: false))
    .fixedSize()
  }
}
