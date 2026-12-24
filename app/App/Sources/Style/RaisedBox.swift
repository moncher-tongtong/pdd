import SwiftUI

extension View {
  /// 바탕 위에 한 겹 올라온 칸이에요.
  func raisedBox(cornerRadius: Double = 10, edge: Color = Theme.hairline) -> some View {
    background(Theme.raised, in: .rect(cornerRadius: cornerRadius))
      .overlay { RoundedRectangle(cornerRadius: cornerRadius).strokeBorder(edge) }
  }
}
