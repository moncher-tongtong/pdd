import SwiftUI

/// 글의 밑줄에 맞춰 놓는 도는 표시예요. iOS의 `ProgressView`는 맞출 자리를 맨 위로 알려 줘서 옆의 글이 아래로 밀려요.
struct BusyMark: View {
  var body: some View {
    ProgressView()
      .controlSize(.mini)
      .alignmentGuide(.firstTextBaseline) { $0[.bottom] }
  }
}
