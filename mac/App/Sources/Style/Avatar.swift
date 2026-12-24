import SwiftUI

/// 사람을 이름의 첫 글자로 보여 줘요.
struct Avatar: View {
  let name: String
  @Fitted private var size = 18

  var body: some View {
    Text(name.prefix(1).uppercased())
      .font(.system(size: size / 2, weight: .semibold))
      .frame(width: size, height: size)
      .background(Theme.selected, in: .circle)
      .accessibilityLabel(name)
  }
}
