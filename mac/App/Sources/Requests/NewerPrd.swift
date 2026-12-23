import SwiftUI

/// 고치는 사이에 바뀐 PRD예요. 보고 나서 이어서 고쳐요.
struct NewerPrd: View {
  let prd: Prd
  let desk: PrdDesk
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    ScrollView {
      PrdDocument(prd: prd)
        .textSelection(.enabled)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(28)
    }
    .safeAreaBar(edge: .bottom) {
      HStack(spacing: 8) {
        Text("내가 고친 칸은 적던 대로 두고, 나머지는 바뀐 것으로 채워요.")
          .font(.callout)
          .foregroundStyle(.secondary)
        Spacer()
        Button("닫기", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
        Button("이어서 고치기") {
          desk.catchUp()
          dismiss()
        }
        .buttonStyle(.borderedProminent)
        .keyboardShortcut(.defaultAction)
      }
      .padding(16)
    }
    .frame(width: 680, height: 560)
  }
}
