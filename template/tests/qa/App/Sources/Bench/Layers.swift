import SwiftUI

struct Layers: View {
  @State private var pressed = "없음"
  @State private var memo = ""
  @State private var isShown = false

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

  private func button(_ name: String) -> some View {
    Button(name) { pressed = name }
  }
}
