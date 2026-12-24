import SwiftUI

/// 평소에는 바탕이 없고, 가리키거나 고르면 옅게 칠해지는 줄이에요.
struct QuietRowStyle: ButtonStyle {
  let isSelected: Bool
  @State private var isHovered = false

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .padding(.horizontal, 8)
      .padding(.vertical, 6)
      .frame(maxWidth: .infinity, minHeight: Device.hitSize, alignment: .leading)
      .background(
        isSelected || configuration.isPressed ? Theme.selected : isHovered ? Theme.hovered : .clear,
        in: .rect(cornerRadius: 7),
      )
      .contentShape(.rect)
      .onHover { isHovered = $0 }
      .accessibilityAddTraits(isSelected ? .isSelected : [])
  }
}

extension ButtonStyle where Self == QuietRowStyle {
  static func quietRow(isSelected: Bool) -> Self {
    QuietRowStyle(isSelected: isSelected)
  }
}
