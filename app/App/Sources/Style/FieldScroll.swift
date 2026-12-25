import SwiftUI

/// 글칸을 담아 미는 자리예요. 적는 동안 칸이 커지거나 화면을 돌리면 마지막 줄이 보이게 밀려요.
struct FieldScroll<Content: View>: View {
  @ContentBuilder let content: Content

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView { content.environment(\.fieldScroll, proxy) }
    }
  }
}

extension View {
  /// 글칸은 커져도 둘러싼 스크롤을 밀지 않아서 적는 줄이 창 밖이나 자판 뒤로 나가요. `FieldScroll` 안에서 대신 밀어요.
  func followsTyping(while isTyping: Bool) -> some View {
    modifier(FollowsTyping(isTyping: isTyping))
  }
}

extension EnvironmentValues {
  @Entry fileprivate var fieldScroll: ScrollViewProxy?
}

private struct FollowsTyping: ViewModifier {
  let isTyping: Bool
  @Namespace private var lastLine
  @Environment(\.fieldScroll) private var scroll

  func body(content: Content) -> some View {
    content
      .background(alignment: .bottom) {
        Color.clear.frame(height: 44).id(lastLine)
      }
      .onGeometryChange(for: CGSize.self, of: \.size) { _ in
        if isTyping {
          scroll?.scrollTo(lastLine)
        }
      }
  }
}
