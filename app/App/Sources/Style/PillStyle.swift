import SwiftUI

/// 여럿 가운데 하나를 고르는 둥근 버튼이에요.
struct PillStyle: ButtonStyle {
  let isSelected: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.callout)
      .lineLimit(1)
      .foregroundStyle(isSelected ? .primary : .secondary)
      .padding(.horizontal, 10)
      .padding(.vertical, 4)
      .background(isSelected || configuration.isPressed ? Theme.selected : .clear, in: .capsule)
      .overlay { Capsule().strokeBorder(Theme.hairline) }
      .frame(minHeight: Device.hitSize)
      .contentShape(.capsule)
      .accessibilityAddTraits(isSelected ? .isSelected : [])
  }
}

extension ButtonStyle where Self == PillStyle {
  static func pill(isSelected: Bool) -> Self {
    PillStyle(isSelected: isSelected)
  }
}
