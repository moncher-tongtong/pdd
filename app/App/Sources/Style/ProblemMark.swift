import SwiftUI

/// 지금 열 수 없는 프로젝트의 줄 끝에 붙여요.
struct ProblemMark: View {
  let problem: String

  var body: some View {
    Image(systemName: "exclamationmark.triangle")
      .foregroundStyle(Theme.returned)
      .accessibilityLabel("지금 열 수 없어요")
      .help(problem)
  }
}
