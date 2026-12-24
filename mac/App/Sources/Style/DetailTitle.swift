import SwiftUI

/// 연 결정이나 아이디어, PRD의 이름이에요.
struct DetailTitle: View {
  let text: String

  var body: some View {
    Text(text).font(.system(size: 24, weight: .semibold)).accessibilityAddTraits(.isHeader)
  }
}
