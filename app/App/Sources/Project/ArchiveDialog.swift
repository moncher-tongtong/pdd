import SwiftUI

extension View {
  /// 보관하면 무엇이 달라지는지 알리고 물어요.
  func archiveDialog(
    for project: String,
    isPresented: Binding<Bool>,
    archive: @escaping () -> Void,
  ) -> some View {
    confirmationDialog(
      "‘\(project)’ 프로젝트를 보관할까요?",
      isPresented: isPresented,
      titleVisibility: .visible,
    ) {
      Button("보관하기", action: archive)
    } message: {
      Text(
        "모두의 목록에서 사라지고, 여기서 기다리던 결정도 세지 않아요. ‘프로젝트 둘러보기’에서 되살리면 사람과 규칙, 기다리던 결정이 그대로 돌아와요."
      )
    }
  }
}
