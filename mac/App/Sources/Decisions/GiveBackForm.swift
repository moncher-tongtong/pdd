import PDDApi
import SwiftUI

/// 돌려보내는 까닭을 적어요.
struct GiveBackForm: View {
  let kind: Decision.Kind
  let send: (String) -> Void
  @State private var reason = ""
  @FocusState private var isFocused: Bool

  var body: some View {
    VStack(alignment: .trailing, spacing: 12) {
      TextField(prompt, text: $reason, axis: .vertical)
        .lineLimit(3 ... 8)
        .focused($isFocused)
        .onSubmit {
          if !reason.isBlank {
            send(reason)
          }
        }
      Button(kind == .prd ? "고칠 것 보내기" : "대화로 돌려보내기") { send(reason) }
        .keyboardShortcut(.defaultAction)
        .disabled(reason.isBlank)
    }
    .padding(16)
    .frame(width: 360)
    // 팝오버에 있는 버튼은 ⌘ 단축키를 듣지 못할 때가 있어서 여기서 들어요.
    .onKeyPress(.return, phases: .down) { press in
      guard press.modifiers.contains(.command), !reason.isBlank else { return .ignored }
      send(reason)
      return .handled
    }
    .onAppear { isFocused = true }
  }

  private var prompt: String {
    switch kind {
    case .prd: "무엇을 고쳐야 하는지 적으면 AI가 이어서 고쳐요"
    case .ask: "여기서 정하지 않는 까닭을 적으면 AI와 이야기하며 정해요"
    }
  }
}
