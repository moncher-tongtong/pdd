import SwiftUI

/// 고친 뒤 Return을 누르거나 다른 곳을 누르면 저장하는 칸이에요. 비우거나 저장하지 못하면 앞의 값으로 돌아가요. 잠그면 읽기만 해요.
struct SavedField: View {
  let title: String
  let value: String
  /// 정한 값이 없을 때 흐리게 보여 주는 글이에요.
  var prompt: String?
  var axis: Axis = .horizontal
  let save: (String) async -> Void
  @State private var draft: String?
  /// 저장하고 있는 글이에요. 저장하는 동안 앞의 값이 비치지 않아요.
  @State private var sent: String?
  @State private var isHovered = false
  @FocusState private var isFocused: Bool
  @Environment(\.isEnabled) private var isEnabled

  var body: some View {
    Group {
      if isEnabled {
        field
      } else {
        Text(value.isEmpty ? prompt ?? "" : value)
          .foregroundStyle(value.isEmpty ? .tertiary : .primary)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .padding(.horizontal, 6)
    .padding(.vertical, 4)
    .frame(minHeight: Device.hitSize)
    .fieldRoom { isFocused = true }
    .background(isHovered && isEnabled ? Theme.hovered : .clear, in: .rect(cornerRadius: 6))
    .overlay {
      if isFocused {
        RoundedRectangle(cornerRadius: 6).strokeBorder(Theme.accent)
      }
    }
    .onHover { isHovered = $0 }
    .followsTyping(while: isFocused)
  }

  private var field: some View {
    TextField(
      title,
      text: Binding { draft ?? sent ?? value } set: { draft = $0 },
      prompt: prompt.map { Text($0) },
      axis: axis,
    )
    .textFieldStyle(.plain)
    .truncationMode(.tail)
    .focused($isFocused)
    .onSubmit { isFocused = false }
    .onKeyPress(.escape) {
      draft = nil
      isFocused = false
      return .handled
    }
    .onChange(of: isFocused) {
      if !isFocused {
        commit()
      }
    }
    .onDisappear(perform: commit)
  }

  private func commit() {
    guard let text = draft else { return }
    draft = nil
    guard text != value, !text.isBlank else { return }
    sent = text
    Task {
      await save(text)
      sent = nil
    }
  }
}
