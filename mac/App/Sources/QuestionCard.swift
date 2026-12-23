import SwiftUI

/// AI가 사람에게 묻는 것과 그 까닭이에요.
struct QuestionCard: View {
  let question: String
  let why: String

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Label("AI의 물음", systemImage: "sparkle")
        .font(.callout)
        .foregroundStyle(Theme.waiting)
      Text(question).font(.title3).fontWeight(.medium)
      Text(why).foregroundStyle(.secondary).lineSpacing(3)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(16)
    .background(Theme.raised, in: .rect(cornerRadius: 10))
    .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
  }
}
