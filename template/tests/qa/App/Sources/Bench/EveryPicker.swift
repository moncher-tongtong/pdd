import SwiftUI

struct EveryPicker: View {
  @State private var page = 1
  @State private var chosen = "없음"
  @State private var dropped = "없음"
  @State private var fruit = "사과"
  @State private var alarm: Date = .init(timeIntervalSince1970: 1_800_000_000)
  @State private var time: Date = .init(timeIntervalSince1970: 1_800_000_000)
  @State private var day: Date = .init(timeIntervalSince1970: 1_800_000_000)
  @State private var isBusy = false
  @State private var isCovered = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Text("쪽 \(page) 카드 \(chosen) 놓은 것 \(dropped) 과일 \(fruit)")
        Text(
          "알람 \(alarm.formatted(.iso8601)) 시각 \(time.formatted(.iso8601.time(includingFractionalSeconds: false))) 날 \(day.formatted(.iso8601.year().month().day()))"
        )
        cards
        Button("오래 걸리는 일") { isBusy = true }
        if isBusy {
          HStack {
            ProgressView()
            Text("기다리는 중")
          }
        }
        Button("덮기") { isCovered = true }
        Button("꺼지기") { fatalError("일부러 껐어요") }
        Picker("과일", selection: $fruit) {
          ForEach(["사과", "배", "감", "귤", "포도"], id: \.self) { Text($0) }
        }
        .pickerStyle(.wheel)
        DatePicker("알람", selection: $alarm).datePickerStyle(.wheel)
        DatePicker("시각", selection: $time, displayedComponents: .hourAndMinute)
        DatePicker("그림 달력", selection: $day, displayedComponents: .date)
          .datePickerStyle(.graphical)
        ForEach(["별", "달"], id: \.self) { name in
          VStack(alignment: .leading) {
            Text("\(name) 카드")
            Text("설명")
            if name == "달" {
              Text("품절")
            }
            Button("고르기") { chosen = name }
          }
          .padding()
          .background(.quaternary)
        }
      }
      .padding()
    }
    .navigationTitle("고르기")
    .environment(\.locale, Locale(identifier: "ko_KR"))
    .fullScreenCover(isPresented: $isCovered) {
      VStack {
        Text("덮은 화면")
        Button("닫기") { isCovered = false }
      }
    }
  }

  @ContentBuilder
  private var cards: some View {
    TabView(selection: $page) {
      ForEach(1...3, id: \.self) { number in
        Text("\(number)번째 쪽")
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .background(.mint)
          .tag(number)
      }
    }
    .tabViewStyle(.page)
    .frame(height: 120)
    ScrollView(.horizontal) {
      HStack {
        ForEach(1...11, id: \.self) { number in
          Button("카드 \(number)") { chosen = "\(number)" }
            .frame(width: 120, height: 60)
            .background(.orange)
        }
      }
    }
    HStack {
      Text("끌 것").padding().background(.pink).draggable("끌 것")
      Text("놓을 곳").padding(30).background(.gray)
        .dropDestination(for: String.self) { items, _ in
          dropped = items.first ?? ""
          return true
        }
    }
  }
}
