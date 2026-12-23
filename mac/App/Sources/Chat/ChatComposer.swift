import SwiftUI

/// 할 말을 적어 보내요. AI가 답하는 동안에는 보내는 대신 답을 멈춰요.
struct ChatComposer: View {
  @Bindable var desk: ChatDesk
  @FocusState private var isFocused: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      RefusalLabel(reason: desk.errand.refusal).font(.callout)
      HStack(alignment: .bottom, spacing: 8) {
        TextField("할 말", text: $desk.draft, prompt: Text("답이나 하고 싶은 말을 적어요"), axis: .vertical)
          .textFieldStyle(.plain)
          .lineLimit(1 ... 10)
          .lineSpacing(3)
          .focused($isFocused)
          .onSubmit { Task { await desk.say() } }
          .onKeyPress(keys: [.return], action: pressReturn)
          .onKeyPress(.escape) {
            isFocused = false
            return .handled
          }
          .padding(.vertical, 5)
        if desk.isReplying {
          Button("답 받기 취소", systemImage: "stop.fill") { Task { await desk.cancelReply() } }
            .disabled(desk.errand.running != nil)
        } else {
          Button("보내기", systemImage: "arrow.up") { Task { await desk.say() } }
            .disabled(!desk.canSay)
        }
      }
      .labelStyle(.iconOnly)
      .buttonStyle(.borderedProminent)
      .buttonBorderShape(.circle)
    }
    .padding(.leading, 14)
    .padding(.trailing, 8)
    .padding(.vertical, 8)
    .glassEffect(in: .rect(cornerRadius: 20))
    .padding(12)
    .focusedValue(desk)
    .onChange(of: desk.wantsFocus, initial: true) {
      if desk.wantsFocus {
        isFocused = true
        desk.wantsFocus = false
      }
    }
  }

  private func pressReturn(_ press: KeyPress) -> KeyPress.Result {
    guard
      press.modifiers.contains(.shift),
      let editor = NSApp.currentEvent?.window?.firstResponder as? NSTextView
    else {
      // 보내지 못하는 동안 그대로 두면 적던 글이 모두 골라져서, 다음 글자를 누를 때 지워져요.
      return desk.isReplying ? .handled : .ignored
    }
    // 조합하던 글자를 먼저 확정해야 줄을 바꿀 때 사라지지 않아요.
    editor.inputContext?.discardMarkedText()
    editor.unmarkText()
    editor.insertNewlineIgnoringFieldEditor(nil)
    return .handled
  }
}
