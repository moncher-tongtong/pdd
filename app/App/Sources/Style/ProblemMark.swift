import SwiftUI

/// 이은 Mac이 일을 하거나 맵을 보내지 못하는 프로젝트의 줄 끝에 붙여요.
struct ProblemMark: View {
  let problem: String

  var body: some View {
    Image(systemName: "exclamationmark.triangle")
      .foregroundStyle(Theme.returned)
      .accessibilityLabel(problem)
      .help(problem)
  }
}
