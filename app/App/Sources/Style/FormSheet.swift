import SwiftUI

extension View {
  /// 시트나 팝오버에 띄우는 것의 크기예요. 좁으면 화면의 폭을 채워요.
  func formSheet(width: CGFloat, height: CGFloat? = nil) -> some View {
    #if os(macOS)
    frame(width: width, height: height)
    #else
    modifier(FormSheet(width: width, height: height)).touchDefaults().holdsKeys()
    #endif
  }
}

#if !os(macOS)
private struct FormSheet: ViewModifier {
  let width: CGFloat
  let height: CGFloat?
  @Narrow private var isNarrow

  func body(content: Content) -> some View {
    if isNarrow {
      content
    } else {
      content
        .frame(idealWidth: width, maxWidth: width, idealHeight: height)
        .presentationSizing(.fitted)
    }
  }
}
#endif
