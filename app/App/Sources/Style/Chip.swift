import SwiftUI

/// 줄 안에 붙는 짧은 정보예요.
struct Chip: View {
  let text: String
  let symbol: String
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    Label(text, systemImage: symbol)
      .labelStyle(.titleAndIcon)
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .oneLine()
      .padding(.horizontal, 8)
      .padding(.vertical, 3)
      .overlay { outline }
  }

  /// 여러 줄이 되면 양끝이 둥근 모양은 글자를 넘어가요.
  @ContentBuilder
  private var outline: some View {
    if typeSize.isAccessibilitySize {
      RoundedRectangle(cornerRadius: 18).strokeBorder(Theme.hairline)
    } else {
      Capsule().strokeBorder(Theme.hairline)
    }
  }
}
