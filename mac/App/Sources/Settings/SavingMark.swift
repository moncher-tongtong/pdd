import SwiftUI

/// 줄을 저장하고 있다는 표시예요. 금방 끝나면 깜박이지 않게 잠깐 기다렸다가 보여요.
struct SavingMark: View {
  let isSaving: Bool

  var body: some View {
    ProgressView()
      .controlSize(.mini)
      .opacity(isSaving ? 1 : 0)
      .animation(isSaving ? .default.delay(0.3) : nil, value: isSaving)
      .accessibilityHidden(!isSaving)
  }
}
