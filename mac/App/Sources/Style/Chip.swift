import SwiftUI

/// 줄 안에 붙는 짧은 정보예요.
struct Chip: View {
  let text: String
  let symbol: String

  var body: some View {
    Label(text, systemImage: symbol)
      .labelStyle(.titleAndIcon)
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .lineLimit(1)
      .padding(.horizontal, 8)
      .padding(.vertical, 3)
      .overlay { Capsule().strokeBorder(Theme.hairline) }
  }
}
