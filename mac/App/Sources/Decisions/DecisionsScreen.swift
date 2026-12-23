import SwiftUI

/// 왼쪽에서 결정을 고르고 오른쪽에서 읽고 결정해요.
struct DecisionsScreen: View {
  let desk: DecisionDesk

  var body: some View {
    HStack(spacing: 0) {
      DecisionList(desk: desk).frame(width: 350)
      Theme.hairline.frame(width: 1).ignoresSafeArea()
      DetailColumn(desk: desk)
    }
    .navigationTitle(Page.decisions.title)
  }
}
