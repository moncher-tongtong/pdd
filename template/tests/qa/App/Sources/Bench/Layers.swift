import SwiftUI

struct Layers: View {
  @State private var pressed = "없음"
  @State private var memo = ""
  @State private var isShown = false
  @State private var isLarge = false
  @State private var isHalf = false
  @State private var isAdded = false

  var body: some View {
    VStack {
      ScrollView {
        VStack { ForEach(1...12, id: \.self) { number in button("칸 \(number)") } }
      }
      .frame(height: 100)
      List {
        TextField("쪽지", text: $memo)
        Button("작은 시트") { isShown = true }
        Circle().frame(width: 20)
          .accessibilityElement()
          .accessibilityLabel("진행률")
          .accessibilityValue("40%")
        ForEach(1...30, id: \.self) { number in button("줄 \(number)") }
        Button("큰 시트") { isLarge = true }
        NavigationLink { Text("수업") } label: {
          VStack(alignment: .leading) {
            Text("수업")
            Text("저녁 7시")
          }
          Spacer()
          Button { pressed = "신청" } label: {
            VStack {
              Text("신청")
              Text("3자리")
            }
          }
          .buttonStyle(.borderless)
        }
        Button("반 시트") { isHalf = true }
      }
    }
    .safeAreaInset(edge: .bottom) {
      Button {
        pressed = "주문하기"
      } label: {
        Text("주문하기").frame(maxWidth: .infinity)
      }
      .buttonStyle(.borderedProminent)
    }
    .navigationTitle("누른 것 \(pressed)")
    .navigationBarTitleDisplayMode(.inline)
    .sheet(isPresented: $isLarge) { basket }
    .sheet(isPresented: $isHalf) { basket.presentationDetents([.medium]) }
    .alert("담았어요", isPresented: $isAdded) { Button("알았어요") {} }
    .sheet(isPresented: $isShown) {
      NavigationStack {
        List { ForEach(1...20, id: \.self) { number in button("시트 줄 \(number)") } }
          .navigationTitle("뜬 시트")
          .navigationBarTitleDisplayMode(.inline)
      }
      .presentationDetents([.medium])
      .presentationBackgroundInteraction(.enabled)
    }
  }

  private var basket: some View { Basket { isAdded = true } }

  private func button(_ name: String) -> some View {
    Button(name) { pressed = name }
  }
}
