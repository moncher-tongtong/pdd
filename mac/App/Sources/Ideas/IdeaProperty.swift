import SwiftUI

/// 아이콘과 값만 보여 주는 속성 한 줄이에요. 이름은 가리키면 나와요.
struct IdeaProperty<Icon: View>: View {
  let name: String
  let value: String
  /// 누르면 갈 수 있는 속성에만 있어요.
  var open: (() -> Void)?
  @ContentBuilder let icon: Icon

  var body: some View {
    Group {
      if let open {
        Button(action: open) { row }.buttonStyle(.quietRow(isSelected: false))
      } else {
        row.padding(.horizontal, 8).padding(.vertical, 6)
      }
    }
    .help(name)
  }

  private var row: some View {
    HStack(spacing: 10) {
      icon.frame(width: 18).foregroundStyle(.secondary)
      Text(value)
    }
    .accessibilityElement()
    .accessibilityLabel(name)
    .accessibilityValue(value)
  }
}
