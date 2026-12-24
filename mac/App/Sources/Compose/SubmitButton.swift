import SwiftUI

/// 적은 것을 보내는 버튼이에요. ⌘↩로도 보내요.
struct SubmitButton: View {
  let title: String
  let isBusy: Bool
  let submit: () async -> Void

  var body: some View {
    Button { Task { await submit() } } label: {
      KeyLabel(title: title, keys: "⌘↩", isBusy: isBusy)
    }
    .keyboardShortcut(.return)
    .buttonBorderShape(.capsule)
  }
}
