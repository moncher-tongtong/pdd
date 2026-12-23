import SwiftUI

/// 본문보다 먼저 봐야 하는 것을 모아 둔 칸이에요.
struct PrdNotice<Content: View>: View {
  let title: String
  let symbol: String
  let color: Color
  @ContentBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Label(title, systemImage: symbol)
        .fontWeight(.medium)
        .foregroundStyle(color)
        .accessibilityAddTraits(.isHeader)
      content
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(16)
    .background(Theme.raised, in: .rect(cornerRadius: 10))
    .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(color.opacity(0.35)) }
  }
}
