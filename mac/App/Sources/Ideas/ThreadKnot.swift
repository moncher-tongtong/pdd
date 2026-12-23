import SwiftUI

/// 한 사람이 한 일이에요. 다음 일까지 가는 선으로 이어요.
struct ThreadKnot<Content: View>: View {
  let name: String
  let isLast: Bool
  @ContentBuilder let content: Content

  var body: some View {
    HStack(alignment: .top, spacing: 10) {
      Avatar(name: name).accessibilityHidden(true)
      content.frame(maxWidth: .infinity, minHeight: 18, alignment: .leading)
    }
    .padding(.bottom, isLast ? 0 : 22)
    .background(alignment: .topLeading) {
      if !isLast {
        Theme.edge.frame(width: 1).padding(.top, 22).padding(.bottom, 4).padding(.leading, 8.5)
      }
    }
  }
}
