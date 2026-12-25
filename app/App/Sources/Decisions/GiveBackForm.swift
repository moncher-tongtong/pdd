import SwiftUI

/// 돌려보내는 까닭을 적어요.
struct GiveBackForm: View {
  let kind: Decision.Kind
  @Binding var reason: String
  let send: () -> Void
  @FocusState private var isFocused: Bool
  @Low private var isLow
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SheetForm(width: 360, padding: 16, spacing: 12, narrowTitle: kind.givingBack) {
      TextField(prompt, text: $reason, axis: .vertical)
        .lineLimit(3 ... 8)
        .focused($isFocused)
        .bezeled()
        .onSubmit {
          if !reason.isBlank {
            send()
          }
        }
    } actions: {
      HStack {
        // 낮은 화면에서는 시트가 화면을 다 덮어서 바깥을 눌러 닫을 수 없어요.
        if isLow {
          Button("취소", role: .cancel) { dismiss() }
        }
        Spacer()
        Button(kind.givingBack) { send() }
          .mainButton()
          .keyboardShortcut(.defaultAction)
          .disabled(reason.isBlank)
      }
    }
    // 팝오버에 있는 버튼은 ⌘ 단축키를 듣지 못할 때가 있어서 여기서 들어요.
    .onKeyPress(.return, phases: .down) { press in
      guard press.modifiers.contains(.command), !reason.isBlank else { return .ignored }
      send()
      return .handled
    }
    .onPlaced { isFocused = true }
  }

  private var prompt: String {
    switch kind {
    case .prd: "무엇을 고쳐야 하는지 적으면 AI가 PRD를 고쳐요"
    case .ask: "여기서 정하지 않는 이유를 적으면 AI와 대화하며 정해요"
    case .merge: "무엇을 고쳐야 하는지 적으면 AI가 고친 뒤에 다시 확인을 요청해요"
    case .hosting: "서버 크기나 비용을 어떻게 바꿔야 하는지 적으면 AI가 다시 정하고 확정을 요청해요"
    case .build: "무엇을 고쳐야 하는지 적으면 AI가 그것부터 고치고 구현을 계속해요"
    }
  }
}
