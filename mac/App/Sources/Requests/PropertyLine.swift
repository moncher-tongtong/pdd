import SwiftUI

/// 그림과 값만 놓은 속성 한 줄이에요. 이름은 가리키면 나와요.
struct PropertyLine<Icon: View>: View {
  let title: String
  let value: String
  /// 누르면 갈 곳이 있을 때만 버튼이 돼요.
  var open: (() -> Void)?
  @ContentBuilder let icon: Icon

  var body: some View {
    Group {
      if let open {
        Button(action: open) { line }.buttonStyle(.quietRow(isSelected: false))
      } else {
        line.padding(.horizontal, 8).padding(.vertical, 6)
      }
    }
    .help(title)
  }

  private var line: some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      icon.frame(width: 18).foregroundStyle(.secondary)
      Text(value).multilineTextAlignment(.leading)
    }
    .accessibilityElement()
    .accessibilityLabel(title)
    .accessibilityValue(value)
  }
}
