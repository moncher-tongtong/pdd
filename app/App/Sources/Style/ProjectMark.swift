import SwiftUI

/// 프로젝트를 이름의 첫 글자로 보여 줘요. 동그란 사람과 헷갈리지 않게 네모예요.
struct ProjectMark: View {
  let name: String
  @Fitted private var size = 18

  var body: some View {
    Text(name.prefix(1).uppercased())
      .font(.system(size: size / 2, weight: .semibold))
      .frame(width: size, height: size)
      .background(Theme.selected, in: .rect(cornerRadius: size / 4))
      .accessibilityHidden(true)
  }
}
