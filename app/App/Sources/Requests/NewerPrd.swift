import SwiftUI

/// 고치는 사이에 바뀐 PRD예요. 보고 나서 이어서 고쳐요.
struct NewerPrd: View {
  let prd: Prd
  let desk: PrdDesk
  @Environment(\.dismiss) private var dismiss
  @Narrow private var isNarrow

  var body: some View {
    let row = isNarrow
      ? AnyLayout(VStackLayout(alignment: .trailing, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    ScrollView {
      PrdDocument(prd: prd)
        .textSelection(.enabled)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(isNarrow ? 20 : 28)
    }
    .safeAreaBar(edge: .bottom) {
      row {
        Text("내가 수정한 항목은 그대로 두고 나머지는 바뀐 내용으로 채워요.")
          .font(.callout)
          .foregroundStyle(.secondary)
          .frame(maxWidth: .infinity, alignment: .leading)
        HStack(spacing: isNarrow ? 20 : 8) {
          Button("닫기", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
          Button("계속 수정하기") {
            desk.catchUp()
            dismiss()
          }
          .mainButton()
          .keyboardShortcut(.defaultAction)
        }
      }
      .padding(16)
    }
    .formSheet(width: 680, height: 560)
  }
}
