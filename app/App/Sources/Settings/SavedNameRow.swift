import SwiftUI

/// 프로젝트나 워크스페이스, 조직의 이름을 바꾸는 줄이에요.
struct SavedNameRow: View {
  let name: String
  /// 이름을 정하기 전에 대신 부르는 말이에요.
  var prompt: String?
  let isSaving: Bool
  let refusal: String?
  let rename: (String) async -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text("이름").font(.subheadline).foregroundStyle(.secondary)
      HStack(spacing: 8) {
        SavedField(title: "이름", value: name, prompt: prompt, save: rename)
          .fontWeight(.medium)
          .padding(.leading, -6)
        SavingMark(isSaving: isSaving)
      }
      RefusalLabel(reason: refusal)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 10)
  }
}
