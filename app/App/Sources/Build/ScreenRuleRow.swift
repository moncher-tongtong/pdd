import PDDApi
import SwiftUI

/// 화면으로 확인할 규칙 하나와, 검사하면서 그 규칙이 보이게 찍은 화면이에요.
struct ScreenRuleRow: View {
  let rule: Components.Schemas.ScreenRuleDto
  let shot: Shot?
  @Binding var isSeen: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Toggle(isOn: $isSeen) {
        Text(rule.text).fixedSize(horizontal: false, vertical: true)
      }
      .toggleStyle(.checkbox)
      switch shot {
      case .taken(let image):
        Image(decorative: image, scale: 1)
          .resizable()
          .aspectRatio(contentMode: .fit)
          .frame(maxWidth: .infinity, maxHeight: 320)
          .clipShape(.rect(cornerRadius: 8))
      case .missing(let reason):
        Text(reason)
          .font(.callout)
          .foregroundStyle(.secondary)
      case nil:
        ProgressView().controlSize(.small)
      }
    }
  }
}
