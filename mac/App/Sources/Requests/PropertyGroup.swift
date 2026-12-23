import SwiftUI

/// 이름 아래에 모아 둔 속성이에요.
struct PropertyGroup<Content: View>: View {
  let title: String
  @ContentBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title)
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .padding(.horizontal, 8)
        .padding(.bottom, 4)
        .accessibilityAddTraits(.isHeader)
      content
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
