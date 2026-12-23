import SwiftUI

/// 사람을 이름의 첫 글자로 보여 줘요.
struct Avatar: View {
  let name: String

  var body: some View {
    Text(name.prefix(1).uppercased())
      .font(.system(size: 9, weight: .semibold))
      .frame(width: 18, height: 18)
      .background(Theme.selected, in: .circle)
      .accessibilityLabel(name)
  }
}
