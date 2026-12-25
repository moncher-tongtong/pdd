import SwiftUI

/// 관리자로 올리거나 내려요. 스스로 내려오면 되돌리지 못해서, 내 것이면 먼저 물어요.
struct ManagerToggle: View {
  let isOn: Bool
  let isMe: Bool
  /// 하나뿐인 관리자처럼 바꿀 수 없는지예요. 까닭은 그 사람의 줄에 나와요.
  let isKept: Bool
  /// 내려올지 묻는 제목이에요.
  let question: String
  /// 내려오면 할 수 없게 되는 것이에요.
  let losses: String
  let toggle: () -> Void
  @State private var isSteppingDown = false

  var body: some View {
    Button {
      if isMe, isOn {
        isSteppingDown = true
      } else {
        toggle()
      }
    } label: {
      Label("관리자", systemImage: "person.badge.key").imageScale(.small)
    }
    .buttonStyle(.pill(isSelected: isOn))
    .disabled(isKept)
    .confirmationDialog(question, isPresented: $isSteppingDown, titleVisibility: .visible) {
      Button("관리자 그만두기", role: .destructive, action: toggle)
    } message: {
      Text("\(losses) 그만두면 여기서 내가 직접 되돌릴 수 없어요.")
    }
  }
}
