import SwiftUI

extension View {
  /// 방금 한 일을 이 뷰의 한쪽에 잠깐 띄워요.
  func toast(of window: WindowDesk, at alignment: Alignment) -> some View {
    overlay(alignment: alignment) {
      if let toast = window.toaster.toast {
        ToastView(toast: toast, window: window)
          .id(toast.id)
          .transition(
            .move(edge: alignment.vertical == .top ? .top : .bottom).combined(with: .opacity)
          )
      }
    }
  }
}
