import SwiftUI

/// 이 시트 위에는 알림창과 달력이 떠요. 담으면 닫히면서 뒤의 화면에 알림창이 떠요.
struct Basket: View {
  let add: () -> Void
  @State private var isAsking = false
  @State private var day: Date = .init(timeIntervalSince1970: 1_800_000_000)
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack {
      Button("비우기") { isAsking = true }
      DatePicker("받는 날", selection: $day, displayedComponents: .date)
      Button("닫기") { dismiss() }
      Button("담기") {
        dismiss()
        add()
      }
    }
    .alert("정말 비워요?", isPresented: $isAsking) { Button("그만") {} }
  }
}
