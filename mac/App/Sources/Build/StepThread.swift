import SwiftUI

/// 구현 과정의 한 줄이에요. 왼쪽에 그림을 놓고 앞뒤의 줄과 세로선으로 이어요.
struct StepThread<Mark: View, Content: View>: View {
  /// 앞의 줄과 띄울 만큼이에요. 세로선은 그 사이도 이어요.
  let top: Double
  var isFirst = false
  var isLast = false
  @ContentBuilder let mark: Mark
  @ContentBuilder let content: Content

  /// 글 첫 줄의 높이예요. 그림은 그 가운데에 와요.
  private static var lineHeight: Double {
    18
  }

  var body: some View {
    HStack(alignment: .top, spacing: 12) {
      mark
        .frame(width: 20, height: Self.lineHeight)
        .background(Theme.surface)
      content.frame(maxWidth: .infinity, minHeight: Self.lineHeight, alignment: .leading)
    }
    .padding(.top, top)
    .padding(.bottom, 3)
    .background(alignment: .topLeading) {
      Theme.edge
        .frame(width: 1)
        .padding(.leading, 9.5)
        .padding(.top, isFirst ? top : 0)
        .frame(maxHeight: isLast ? top + Self.lineHeight / 2 : nil, alignment: .top)
        .accessibilityHidden(true)
    }
  }
}
