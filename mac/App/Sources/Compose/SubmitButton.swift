import SwiftUI

/// 적은 것을 보내는 버튼이에요. ⌘↩로도 보내요.
struct SubmitButton: View {
  let title: String
  let isBusy: Bool
  let submit: () async -> Void

  var body: some View {
    Button { Task { await submit() } } label: {
      HStack(spacing: 6) {
        BusyLabel(title: title, isBusy: isBusy)
        Text("⌘↩").font(.caption).opacity(0.7).accessibilityHidden(true)
      }
    }
    .keyboardShortcut(.return)
    .buttonBorderShape(.capsule)
  }
}
