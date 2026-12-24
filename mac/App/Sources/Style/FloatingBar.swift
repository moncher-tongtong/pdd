import SwiftUI

extension View {
  /// 본문 아래에 떠서 읽는 동안에도 남아 있는 막대예요. `safeAreaBar(edge: .bottom)`에 놓아요.
  func floatingBar() -> some View {
    padding(.horizontal, 16)
      .padding(.vertical, 12)
      .glassEffect(in: .rect(cornerRadius: 18))
      .overlay { RoundedRectangle(cornerRadius: 18).strokeBorder(Theme.hairline) }
      .frame(maxWidth: 680)
      .padding(.horizontal, 24)
      .padding(.bottom, 16)
  }
}
