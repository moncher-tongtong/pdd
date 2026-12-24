import SwiftUI

/// 그림과 값을 놓은 속성 한 줄이에요. 이름은 가리키면 나오고, 가리킬 수 없는 기기에서는 값과 함께 적어요.
struct PropertyLine<Icon: View>: View {
  let title: String
  let value: String
  /// 누르면 갈 곳이 있을 때만 버튼이 돼요.
  var open: (() -> Void)?
  var showsTitle = true
  @ContentBuilder let icon: Icon

  var body: some View {
    Group {
      if let open {
        Button(action: open) { line }.buttonStyle(.quietRow(isSelected: false))
      } else {
        line.padding(.horizontal, 8).padding(.vertical, 6).frame(minHeight: Device.hitSize)
      }
    }
    .help(title)
  }

  private var line: some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      icon.glyphColumn(width: 18).foregroundStyle(.secondary)
      PropertyText(title: showsTitle ? title : nil, value: value)
        .multilineTextAlignment(.leading)
    }
    .accessibilityElement()
    .accessibilityLabel(title)
    .accessibilityValue(value)
  }
}
