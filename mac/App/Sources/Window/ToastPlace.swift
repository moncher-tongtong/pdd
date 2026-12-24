import SwiftUI

extension View {
  /// 방금 한 일을 이 뷰의 한쪽에 잠깐 띄워요.
  func toast(of workspace: Workspace, at alignment: Alignment) -> some View {
    overlay(alignment: alignment) {
      if let toast = workspace.toaster.toast {
        ToastView(toast: toast, workspace: workspace)
          .id(toast.id)
          .transition(
            .move(edge: alignment.vertical == .top ? .top : .bottom).combined(with: .opacity)
          )
      }
    }
  }
}
