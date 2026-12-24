import SwiftUI

/// 고르는 버튼을 한 줄에 늘어놓아요. 글자를 키워 자리가 모자라면 옆으로 밀어요.
struct PillRow<Pills: View>: View {
  @ContentBuilder let pills: Pills

  var body: some View {
    ViewThatFits(in: .horizontal) {
      HStack(spacing: 6) { pills }
      ScrollView(.horizontal) {
        HStack(spacing: 6) { pills }
      }
      .scrollIndicators(.never)
    }
  }
}
