import SwiftUI

/// 코드와 기능 맵이 맞지 않는 곳이에요. 없으면 아무것도 보이지 않아요.
struct ProblemList: View {
  let problems: [String]

  var body: some View {
    if !problems.isEmpty {
      DisclosureGroup {
        ProblemLines(problems: problems).frame(maxHeight: 160).padding(.top, 6)
      } label: {
        Label("코드와 기능 맵이 맞지 않는 곳 \(problems.count)개", systemImage: "exclamationmark.triangle")
          .foregroundStyle(Theme.waiting)
      }
      .padding(12)
      .background(Theme.raised, in: .rect(cornerRadius: 10))
      .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
      .padding(.horizontal, 16)
      .padding(.bottom, 8)
    }
  }
}
