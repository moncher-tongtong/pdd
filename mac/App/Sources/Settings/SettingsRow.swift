import SwiftUI

/// 왼쪽에 무엇을 정하는지, 오른쪽에 정하는 것을 놓아요.
struct SettingsRow<Control: View>: View {
  let title: String
  var guide = ""
  @ContentBuilder let control: Control
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let isHuge = typeSize.isAccessibilitySize
    let row = isHuge
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 16))
    row {
      VStack(alignment: .leading, spacing: 2) {
        Text(title)
        if !guide.isEmpty {
          Text(guide).font(.callout).foregroundStyle(.secondary)
        }
      }
      if !isHuge {
        Spacer()
      }
      control
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 16)
    .padding(.vertical, 10)
    .frame(minHeight: 52)
  }
}
