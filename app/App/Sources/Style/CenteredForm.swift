import SwiftUI

/// 화면 가운데 놓는 양식이에요. 화면 자판이 올라오거나 글자를 키워 자리가 모자라면 밀어서 봐요.
struct CenteredForm<Content: View>: View {
  @Fitted private var width: Double
  private let spacing: Double
  private let content: Content

  init(width: Double, spacing: Double, @ContentBuilder content: () -> Content) {
    _width = Fitted(wrappedValue: width)
    self.spacing = spacing
    self.content = content()
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: spacing) { content }
        .frame(maxWidth: width, alignment: .leading)
        .padding(24)
        .frame(maxWidth: .infinity)
    }
    .defaultScrollAnchor(.center, for: .alignment)
    .scrollBounceBehavior(.basedOnSize)
  }
}
