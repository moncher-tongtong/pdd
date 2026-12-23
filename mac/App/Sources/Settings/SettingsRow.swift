import SwiftUI

/// 왼쪽에 무엇을 정하는지, 오른쪽에 정하는 것을 놓아요.
struct SettingsRow<Control: View>: View {
  let title: String
  var guide = ""
  @ContentBuilder let control: Control

  var body: some View {
    HStack(spacing: 16) {
      VStack(alignment: .leading, spacing: 2) {
        Text(title)
        if !guide.isEmpty {
          Text(guide).font(.callout).foregroundStyle(.secondary)
        }
      }
      Spacer()
      control
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 10)
    .frame(minHeight: 52)
  }
}
