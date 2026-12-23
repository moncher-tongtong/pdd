import SwiftUI

/// 본문 오른쪽에 같은 바탕으로 이어 놓는 칸이에요.
///
/// `.inspector`는 본문과 다른 바탕을 깔아서 쓰지 않아요.
struct SideColumn<Column: View>: ViewModifier {
  let isOpen: Bool
  /// 창이 넓으면 넓게, 좁으면 좁게 써요.
  let width: ClosedRange<Double>
  @ContentBuilder let column: Column

  func body(content: Content) -> some View {
    HStack(spacing: 0) {
      content.frame(maxWidth: .infinity, maxHeight: .infinity)
      if isOpen {
        column
          .frame(minWidth: width.lowerBound, maxWidth: width.upperBound)
          .transition(.move(edge: .trailing).combined(with: .opacity))
      }
    }
    .animation(.snappy(duration: 0.2), value: isOpen)
  }
}
