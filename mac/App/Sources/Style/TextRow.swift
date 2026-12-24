import SwiftUI

/// 짧은 글을 이어 놓은 한 줄이에요. 글자를 키워 자리가 모자라면 글마다 줄을 나눠요.
struct TextRow<Texts: View>: View {
  let spacing: Double
  @ContentBuilder let texts: Texts

  var body: some View {
    ViewThatFits(in: .horizontal) {
      HStack(spacing: spacing) { texts }
      VStack(alignment: .leading, spacing: 2) { texts }
    }
  }
}
