import SwiftUI

/// 아직 만들지 않은 화면의 자리예요.
struct ComingPane: View {
  let title: String

  var body: some View {
    ContentUnavailableView(
      title,
      systemImage: "hammer",
      description: Text("아직 앱에 없어요. 브라우저에서 볼 수 있어요."),
    )
  }
}
