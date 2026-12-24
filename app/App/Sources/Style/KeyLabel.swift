import SwiftUI

/// 버튼의 글자와 단축키예요. 자리가 모자라면 글자를 줄이지 않고 단축키를 감춰요.
struct KeyLabel: View {
  let title: String
  let keys: String
  var isBusy = false
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let isHuge = typeSize.isAccessibilitySize
    let label = BusyLabel(title: title, isBusy: isBusy)
      .lineLimit(isHuge ? nil : 1)
      .fixedSize(horizontal: !isHuge, vertical: true)
    ViewThatFits(in: .horizontal) {
      HStack(spacing: 6) {
        label
        KeyHint(keys: keys)
      }
      label
    }
  }
}

extension View {
  /// 단축키를 버튼에 적을 자리가 없으면, 가리킬 때 나오는 말의 끝에 적어요.
  func help(_ text: String, keys: String) -> some View {
    help("\(text) (\(keys))")
  }
}
