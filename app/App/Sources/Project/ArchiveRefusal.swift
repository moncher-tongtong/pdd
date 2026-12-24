import SwiftUI

/// 프로젝트의 줄에서 시킨 보관을 서버가 받지 않으면 까닭을 알려요. 하고 있는 일을 모두 적어서 길 수 있어요.
struct ArchiveRefusal: ViewModifier {
  let window: WindowDesk
  /// 시트가 이 뷰를 가리고 있는지예요. 가려져 있으면 알림이 뜨지 못해서 걷힐 때까지 기다려요.
  let isCovered: Bool

  private var reason: String? {
    isCovered ? nil : window.refusedArchive?.lifecycle.errand.refusal
  }

  func body(content: Content) -> some View {
    content.alert(
      "‘\(window.refusedArchive?.name ?? "")’ 프로젝트를 보관하지 못했어요",
      isPresented: Binding { reason != nil } set: { _ in
        window.refusedArchive?.lifecycle.errand.dismissRefusal()
        window.refusedArchive = nil
      },
    ) {
      Button("확인") {}
    } message: {
      Text(reason ?? "")
    }
  }
}
