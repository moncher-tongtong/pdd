import Hello
import SwiftUI

/// 앱을 열면 나오는 첫 화면이에요.
struct ContentView: View {
  let model: ContentViewModel

  var body: some View {
    VStack {
      if model.showsHello {
        HelloButton(model: model.hello)
      } else {
        ContentUnavailableView("지금은 쓸 수 있는 기능이 없어요", systemImage: "moon.zzz")
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .task { await model.refreshFlags() }
  }
}
