import SwiftUI

/// 물음과 사람이 정한 답이에요.
struct PrdAnswer: View {
  let question: String
  let answer: String
  let color: Color

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(question).foregroundStyle(.secondary)
      Text(answer).fontWeight(.medium)
    }
    .padding(.leading, 14)
    .overlay(alignment: .leading) {
      Capsule().fill(color).frame(width: 3)
    }
    .accessibilityElement(children: .combine)
  }
}
