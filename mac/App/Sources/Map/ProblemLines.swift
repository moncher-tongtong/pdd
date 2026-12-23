import SwiftUI

/// 맞지 않는 곳을 한 줄씩 적어요. 자리보다 길면 그 안에서 밀어서 봐요.
struct ProblemLines: View {
  let problems: [String]

  var body: some View {
    ViewThatFits(in: .vertical) {
      lines
      ScrollView { lines }
    }
    .textSelection(.enabled)
    .foregroundStyle(.secondary)
  }

  private var lines: some View {
    VStack(alignment: .leading, spacing: 4) {
      ForEach(problems, id: \.self) { Text($0) }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
