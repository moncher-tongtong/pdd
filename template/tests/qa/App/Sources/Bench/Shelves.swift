import SwiftUI

/// 카드 하나가 통째로 단추라서 안의 글자가 한 줄로 합쳐 읽혀요.
struct Shelves: View {
  @State private var picked = "없음"

  var body: some View {
    ScrollView {
      Text("고른 것 \(picked)")
      LazyVGrid(columns: [GridItem(), GridItem()]) {
        card("사과", "1000원")
        card("배", "2000원", "품절")
        card("밤")
        card("귤", "품절")
      }
      VStack {
        card("감", "3000원", "품절")
        card("무화과", "4000원")
      }
      .padding(.top, 40)
      ForEach(["첫 글", "둘째 글"], id: \.self) { title in
        VStack(alignment: .leading) {
          card(title, "하늘")
          Button { picked = "\(title) 좋아요" } label: {
            HStack {
              Text("좋아요")
              Text("\(title.count)")
            }
          }
        }
        .padding(.top, 40)
      }
    }
    .navigationTitle("진열장")
    .navigationBarTitleDisplayMode(.inline)
  }

  private func card(_ texts: String...) -> some View {
    Button { picked = texts[0] } label: {
      VStack(alignment: .leading) { ForEach(texts, id: \.self) { Text($0) } }
        .padding()
        .background(.quaternary)
    }
  }
}
