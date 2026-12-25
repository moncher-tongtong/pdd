import SwiftUI

/// 단추가 아니라 줄을 골라요. 아래에는 위쪽만 걸쳐 보이는 큰 카드가 있어요.
struct Choosing: View {
  @State private var season: String?

  var body: some View {
    List(selection: $season) {
      Text("봄").tag("봄")
      HStack {
        Text("여름")
        Text("바다")
      }
      .tag("여름")
    }
    .safeAreaInset(edge: .bottom) {
      ScrollView {
        Button {} label: {
          VStack {
            Text("긴 카드")
            Text("바다")
            Spacer()
          }
          .frame(maxWidth: .infinity)
          .frame(height: 400)
          .background(.quaternary)
        }
      }
      .frame(height: 80)
    }
    .navigationTitle("고르는 목록")
  }
}
