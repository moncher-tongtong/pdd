import SwiftUI

extension View {
  /// 여러 프로젝트에서 한꺼번에 내보내면 무엇이 달라지는지 알리고 물어요.
  func personRemovalDialog(
    _ title: String,
    verb: String = "내보내기",
    losing losses: String,
    isPresented: Binding<Bool>,
    remove: @escaping () -> Void,
  ) -> some View {
    confirmationDialog(title, isPresented: isPresented, titleVisibility: .visible) {
      Button(verb, role: .destructive, action: remove)
    } message: {
      Text(
        "\(losses) 그동안 쓴 글은 ‘나간 사람’이라는 이름으로 남고 혼자 맡던 일은 프로젝트의 관리자가 넘겨받아요. 관리자가 없어진 프로젝트는 워크스페이스의 관리자가 ‘프로젝트 둘러보기’에서 관리자로 들어가 넘겨받을 수 있어요."
      )
    }
  }
}
