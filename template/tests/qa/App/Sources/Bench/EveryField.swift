import SwiftUI

struct EveryField: View {
  @State private var title = ""
  @State private var secret = ""
  @State private var lines = ""
  @State private var essay = "처음 글"
  @State private var isOn = false
  @State private var count = 0
  @State private var kind = "소설"
  @State private var size = "작게"
  @State private var color = "빨강"
  @State private var day: Date = .init(timeIntervalSince1970: 1_800_000_000)
  @State private var isDone = false

  var body: some View {
    NavigationStack {
      Form {
        Section("적은 것") {
          Text("제목은 \(title)")
          Text("비밀은 \(secret.count)글자")
          Text("내용은 \(lines)")
          Text("긴 글은 \(essay)")
          Text("\(isOn ? "알림 켬" : "알림 끔") \(count)개 \(kind) \(size) \(color)")
          Text("날은 \(day.formatted(.iso8601))")
          if isDone {
            Text("다 적었어요")
          }
        }
        Section("칸") {
          TextField("제목", text: $title)
          SecureField("비밀번호", text: $secret)
          TextField("내용", text: $lines, axis: .vertical).lineLimit(2...5)
          LabeledContent("별명") { TextField("없음", text: $title) }
          TextEditor(text: $essay).frame(height: 80).accessibilityLabel("긴 글")
          Toggle("알림", isOn: $isOn)
          Stepper("개수", value: $count)
          Picker("갈래", selection: $kind) { options("소설", "시", "수필") }
          Picker("크기", selection: $size) { options("작게", "크게") }.pickerStyle(.segmented)
          Picker("색", selection: $color) { options("빨강", "파랑") }.pickerStyle(.navigationLink)
          DatePicker("날짜", selection: $day)
          Button("끝") { isDone = true }.disabled(title.isEmpty)
        }
      }
      .navigationTitle("적기")
      .scrollDismissesKeyboard(.immediately)
    }
  }

  private func options(_ names: String...) -> some View {
    ForEach(names, id: \.self) { Text($0) }
  }
}
