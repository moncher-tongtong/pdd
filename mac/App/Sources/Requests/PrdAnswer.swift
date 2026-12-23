import SwiftUI

/// 물음과 사람이 정한 답이에요.
struct PrdAnswer: View {
  let question: String
  let answer: String

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(question).foregroundStyle(.secondary)
      Text(answer)
    }
  }
}
