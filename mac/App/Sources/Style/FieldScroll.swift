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
  /// iOS의 `TextField`는 커져도 둘러싼 스크롤을 밀지 않아서 적는 줄이 자판에 가려져요. `FieldScroll` 안에서 대신 밀어요.
  func followsTyping(while isTyping: Bool) -> some View {
    #if os(macOS)
    self
    #else
    modifier(FollowsTyping(isTyping: isTyping))
    #endif
  }
}

extension EnvironmentValues {
  @Entry fileprivate var fieldScroll: ScrollViewProxy?
}

#if !os(macOS)
private struct FollowsTyping: ViewModifier {
  let isTyping: Bool
  @Namespace private var lastLine
  @Environment(\.fieldScroll) private var scroll

  func body(content: Content) -> some View {
    content
      .background(alignment: .bottom) {
        Color.clear.frame(height: Device.hitSize).id(lastLine)
      }
      .onGeometryChange(for: CGSize.self, of: \.size) { _ in
        if isTyping {
          scroll?.scrollTo(lastLine)
        }
      }
  }
}
#endif
