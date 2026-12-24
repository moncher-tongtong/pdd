import SwiftUI

/// 목록의 한 줄이에요.
struct ListRowStyle: ButtonStyle {
  let isHighlighted: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .lineLimit(1)
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
      .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
      .background(
        configuration.isPressed ? Theme.selected : isHighlighted ? Theme.hovered : .clear
      )
      .overlay(alignment: .bottom) { Theme.hairline.frame(height: 1) }
      .contentShape(.rect)
  }
}

extension ButtonStyle where Self == ListRowStyle {
  static func listRow(isHighlighted: Bool) -> Self {
    ListRowStyle(isHighlighted: isHighlighted)
  }
}
