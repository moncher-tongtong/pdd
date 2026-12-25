import MapKit
import SwiftUI
import Testing

/// `Screen`이 macOS와 iOS에서 같은 것을 찾아 누르는지 확인해요.
@MainActor
struct ScreenTests {
  @MainActor @Observable
  final class Log {
    var done: [String] = []
    var text = "적어 둔 글"
    var memos: [String: String] = [:]
    var isOn = false
    var fruit = "사과"
    var day: Date = .init(timeIntervalSince1970: 1_798_000_000)
    var picked: String?
    var isOpen = false
    var isNextOpen = false
    var ticks = 0
  }

  private let log: Log = .init()

  @Test
  func `이름이 같은 단추는 같은 줄이나 카드의 것을 눌러요`() async throws {
    let long = "좁은 칸에서 여러 줄로 이어지는 아주 긴 제목이에요"
    let screen = Screen(ScrollView {
      ForEach(["카드 가", "카드 나"], id: \.self) { name in
        VStack {
          Text(name)
          Text("긴 설명이에요.").frame(height: 90)
          Button("열기") { log.done.append(name) }
        }
      }
      LazyVGrid(columns: [GridItem(), GridItem()]) {
        ForEach(["칸 가", "칸 나", "칸 다", "칸 라"], id: \.self) { name in
          VStack {
            Text(name)
            Button("담기") { log.done.append(name) }
          }
        }
      }
      HStack(alignment: .top) {
        ForEach([long, "짧은 제목"], id: \.self) { name in
          VStack {
            Text(name)
            Button("보기") { log.done.append(name) }
          }
        }
      }
      .frame(width: 260)
      ForEach(["일 가", "일 나"], id: \.self) { name in
        HStack {
          Text(name)
          Spacer()
          Button("끝냄") { log.done.append(name) }
        }
      }
    })
    let presses = [
      ("열기", "카드 나"),
      ("열기", "카드 가"),
      ("담기", "칸 가"),
      ("담기", "칸 나"),
      ("담기", "칸 다"),
      ("담기", "칸 라"),
      ("보기", long),
      ("보기", "짧은 제목"),
      ("끝냄", "일 나"),
      ("끝냄", "일 가"),
    ]
    for (button, place) in presses {
      try await screen.press(button, in: place)
      #expect(log.done.last == place)
    }
  }

  @Test
  func `제목이 단추 아래에 있거나 단추와 떨어져 있어도 같은 카드의 것을 눌러요`() async throws {
    let screen = Screen(ScrollView {
      TextField("찾기", text: .constant("책 나"))
      Text("읽을 책 여섯 권").font(.title)
      LazyVGrid(columns: [GridItem(), GridItem(), GridItem()]) {
        ForEach(["책 가", "책 나", "책 다", "책 라", "책 마", "책 바"], id: \.self) { name in
          VStack {
            Color.gray.frame(height: 160).overlay(alignment: .topTrailing) {
              Button("좋아요", systemImage: "heart") { log.done.append(name) }
            }
            Text(name)
          }
        }
      }
      LazyVGrid(columns: [GridItem(), GridItem()]) {
        ForEach(["글 가", "글 나", "글 다", "글 라"], id: \.self) { name in
          VStack(alignment: .leading) {
            Text(name).font(.title)
            HStack {
              Spacer()
              Button("담기") { log.done.append(name) }
            }
          }
        }
      }
    })
    for (button, places) in [
      ("좋아요", ["책 가", "책 나", "책 라", "책 바"]),
      ("담기", ["글 가", "글 나", "글 다", "글 라"]),
    ] {
      for place in places {
        try await screen.press(button, in: place)
        #expect(log.done.last == place)
      }
    }
  }

  @Test
  func `다른 카드에만 있으면 없다고 해요`() async throws {
    let screen = Screen(ScrollView {
      ForEach(["우유", "빵", "과자"], id: \.self) { name in
        VStack(alignment: .leading) {
          Text(name)
          Text("설명이에요.")
          if name != "우유" {
            Button("담기") { log.done.append(name) }
          }
          if name == "빵" {
            Button("맛보기") { log.done.append(name) }
          }
        }
        .padding()
      }
      HStack(alignment: .top, spacing: 40) {
        ForEach(["귤", "감"], id: \.self) { name in
          VStack {
            Text(name)
            Text(name == "감" ? "새로 옴" : "곧 떨어짐")
            if name == "감" {
              Button("사기") { log.done.append(name) }
            }
          }
        }
      }
    })
    for (button, place) in [("담기", "우유"), ("맛보기", "우유"), ("사기", "귤")] {
      await #expect(throws: Screen.Problem.self) { try await screen.press(button, in: place) }
    }
    for (button, place) in [("담기", "빵"), ("담기", "과자"), ("맛보기", "빵"), ("사기", "감")] {
      try await screen.press(button, in: place)
      #expect(log.done.last == place)
    }
  }

  @Test
  func `한 카드나 줄 안에서 묶음이 나뉘어도 같은 것이에요`() async throws {
    let screen = Screen(ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        VStack(alignment: .leading) {
          Text("우유")
          Text("오늘 짠 우유예요.")
        }
        VStack(alignment: .leading) {
          Text("3,000원")
          Text("3개 남음")
        }
        Button("담기") { log.done.append("우유") }
      }
      .padding(.bottom, 40)
      ForEach(["빵", "과자"], id: \.self) { name in
        HStack(alignment: .top) {
          VStack(alignment: .leading) {
            Text(name)
            Text("설명이에요.")
          }
          Spacer()
          VStack(alignment: .trailing) {
            Text("\(name) 값")
            Text("남음")
            Button("사기") { log.done.append(name) }
          }
        }
      }
      HStack {
        Text("귤")
        Text("2개")
        Button("빼기") { log.done.append("귤") }
      }
    })
    for (button, place) in [("담기", "우유"), ("사기", "빵"), ("사기", "과자"), ("빼기", "귤")] {
      try await screen.press(button, in: place)
      #expect(log.done.last == place)
    }
  }

  @Test
  func `목록에서는 같은 줄의 단추와 칸을 써요`() async throws {
    let screen = Screen(NavigationStack {
      List(["바다", "산"], id: \.self) { name in
        HStack {
          Text(name)
          Text("읽음")
          TextField("메모", text: Binding { log.memos[name] ?? "" } set: { log.memos[name] = $0 })
          Button("읽음") { log.done.append(name) }.buttonStyle(.borderless)
        }
      }
    })
    try await screen.press("읽음", in: "산")
    try await screen.type("좋아요", into: "메모", in: "산")
    #expect(log.done == ["산"])
    #expect(log.memos["산"] == "좋아요")
    #expect(log.memos["바다"] ?? "" == "")
  }

  @Test
  func `칸 옆에 있는 글자로도 같은 줄의 칸에 적어요`() async throws {
    let screen = Screen(VStack {
      ForEach(["바다", "산"], id: \.self) { name in
        HStack {
          Text(name)
          Text("쪽수")
          TextField("0", text: Binding { log.memos[name] ?? "" } set: { log.memos[name] = $0 })
        }
      }
    })
    try await screen.type("300", into: "0", in: "산")
    #expect(log.memos["산"] == "300")
    await #expect(throws: Screen.Problem.self) { try await screen.type("1", into: "쪽수") }
    #if os(iOS)
    try await screen.type("20", into: "쪽수", in: "산")
    #expect(log.memos["산"] == "20")
    #endif
    #expect(log.memos["바다"] ?? "" == "")
  }

  @Test
  func `이름이 같은 줄과 단추를 가려 눌러요`() async throws {
    @Bindable var log = log
    let screen = Screen(VStack {
      List(["소설", "시"], id: \.self, selection: $log.picked) { Text($0) }
      ForEach(["시", "메모"], id: \.self) { title in
        HStack {
          Text(title)
          Button("고치기") { log.done.append(title) }
        }
      }
      Button("소설") { log.done.append("단추") }
    })
    try await screen.press("고치기", in: "시")
    await #expect(throws: Screen.Problem.self) { try await screen.press("소설") }
    #expect(log.done == ["시"])
    try await screen.press("소설", in: "소설")
    #expect(log.picked == "소설")
    try await screen.press("소설", in: "메모")
    #expect(log.done == ["시", "단추"])
  }

  @Test
  func `줄을 옆으로 밀면 나오는 단추를 눌러요`() async throws {
    let screen = Screen(List {
      ForEach(["바다", "산"], id: \.self) { name in
        Text(name).swipeActions {
          Button("지우기") { log.done.append(name) }
        }
      }
      ForEach(["강", "들"], id: \.self) { Text($0) }.onDelete { log.done.append("\($0.first ?? -1)") }
    })
    try await screen.press("지우기", in: "산")
    try await screen.press("Delete", in: "들")
    #expect(log.done == ["산", "1"])
  }

  @Test
  func `누르면 할 일이 없거나 메뉴가 없으면 던져요`() async {
    let screen = Screen(NavigationStack {
      VStack {
        Text("담기").accessibilityAddTraits(.isButton)
        NavigationLink("데미안") { Button("지우기") { log.done.append("지우기") } }
      }
    })
    await #expect(throws: Screen.Problem.self) { try await screen.press("담기") }
    await #expect(throws: Screen.Problem.self) { try await screen.choose("지우기", from: "데미안") }
    #expect(log.done.isEmpty)
  }

  @Test
  func `가려진 것이 아니라 그것의 메뉴에서 골라요`() async throws {
    let screen = Screen(VStack {
      ForEach(["책", "메모"], id: \.self) { kind in
        ScrollView {
          ForEach(1..<11) { number in
            Text("\(kind) \(number)").frame(height: 60).contextMenu {
              Button("지우기") { log.done.append("\(kind) \(number)") }
            }
          }
        }
        .frame(height: 200)
      }
    })
    for place in ["책 8", "메모 9", "책 1"] {
      try await screen.choose("지우기", from: place)
      #expect(log.done.last == place)
    }
  }

  @Test
  func `띄우자마자 목록에 있는 글자를 봐요`() async {
    let screen = Screen(List(["바다", "산"], id: \.self) { Text($0) })
    await #expect(throws: Screen.Problem.self) { try await screen.hides("바다") }
  }

  @Test
  func `줄을 끌어 옮겨요`() async throws {
    let screen = Screen(VStack {
      Text("바다")
      List {
        ForEach(["바다", "산", "숲"], id: \.self) { Text($0) }
          .onMove { log.done.append("\($0.first ?? -1) \($1)") }
      }
    })
    try await screen.move("바다", to: "숲")
    try await screen.move("숲", to: "바다")
    #expect(log.done == ["0 3", "2 0"])
  }

  @Test
  func `사이드바의 묶음 안에서 줄을 끌어 옮겨요`() async throws {
    let screen = Screen(NavigationSplitView {
      List {
        ForEach([["바다", "산", "숲"], ["강", "들", "섬"]], id: \.self) { places in
          Section("\(places[0])부터") {
            ForEach(places, id: \.self) { Text($0) }
              .onMove { log.done.append("\(places[0]) \($0.first ?? -1) \($1)") }
          }
        }
      }
    } detail: {
      Text("책")
    })
    try await screen.move("바다", to: "숲")
    try await screen.move("섬", to: "강")
    #expect(log.done == ["바다 0 3", "강 2 0"])
  }

  @Test
  func `칸에 글과 날짜와 시각을 적어요`() async throws {
    @Bindable var log = log
    let screen = Screen(Form {
      TextField("이름", text: $log.text).onSubmit { log.done.append("냄") }
      DatePicker("때", selection: $log.day)
    })
    try await screen.type("바다\n", into: "이름")
    #expect(log.text == "바다")
    #expect(log.done == ["냄"])
    for (text, picked) in [
      ("2027-03-04 09:30", "2027-03-04T09:30:00"),
      ("2027-03-05", "2027-03-05T09:30:00"),
      ("10:15", "2027-03-05T10:15:00"),
    ] {
      try await screen.type(text, into: "때")
      let style = Date.ISO8601FormatStyle(timeZone: .current).year().month().day()
      #expect(log.day.formatted(style.time(includingFractionalSeconds: false)) == picked)
    }
  }

  @Test
  func `토글을 켜고 피커와 메뉴와 길게 누르는 메뉴에서 골라요`() async throws {
    @Bindable var log = log
    let screen = Screen(Form {
      Toggle("알림", isOn: $log.isOn)
      Picker("과일", selection: $log.fruit) {
        ForEach(["사과", "배"], id: \.self) { Text($0) }
      }
      .pickerStyle(.menu)
      Menu("더 보기") {
        Button("복사") { log.done.append("복사") }
        Menu("보내기") {
          Button("메일") { log.done.append("메일") }
        }
      }
      Text("사진").contextMenu {
        Button("지우기") { log.done.append("지우기") }
      }
    })
    try await screen.press("알림")
    try await screen.choose("배", from: "과일")
    try await screen.choose("복사", from: "더 보기")
    try await screen.choose("메일", from: "더 보기")
    try await screen.choose("지우기", from: "사진")
    #expect(log.isOn)
    #expect(log.fruit == "배")
    #expect(log.done == ["복사", "메일", "지우기"])
  }

  @Test
  func `함께 뜬 두 화면에서 저마다의 메뉴를 골라요`() async throws {
    func screen(_ name: String) -> Screen {
      Screen(Menu("더 보기") {
        Button(name) { log.done.append(name) }
      })
    }
    let sea = screen("바다")
    let forest = screen("숲")
    async let first: Void = sea.choose("바다", from: "더 보기")
    async let second: Void = forest.choose("숲", from: "더 보기")
    _ = try await (first, second)
    #expect(Set(log.done) == ["바다", "숲"])
  }

  @Test
  func `링크는 브라우저를 열지 않고 주소를 남겨요`() async throws {
    let url = try #require(URL(string: "https://example.com/a"))
    let screen = Screen(Link("주소", destination: url))
    try await screen.press("주소")
    #expect(screen.openedURLs == [url])
  }

  @Test
  func `시트에 잇따라 뜨는 시트의 단추를 눌러요`() async throws {
    let screen = Screen(Chain(log: log))
    try await screen.press("시작")
    try await screen.type("시트의 글", into: "이름")
    try await screen.press("다음")
    try await screen.press("다음")
    #expect(log.text == "시트의 글")
    #expect(log.done == ["첫째", "둘째"])
  }

  @Test
  func `꺼진 단추는 누르지 못하고, 까닭에 줄과 보이는 글자를 적어요`() async throws {
    let screen = Screen(VStack {
      Text("여행 준비")
      Button("저장") {}.disabled(true)
    })
    try await screen.disables("저장")
    let line = #line + 1
    let problem = await #expect(throws: Screen.Problem.self) {
      try await screen.press("저장")
    }
    #expect(problem?.description.hasPrefix("\(line)번째 줄: ") == true)
    #expect(problem?.description.contains("여행 준비 | 저장") == true)
  }

  @Test
  func `글자의 일부만 같으면 보인다고도 사라졌다고도 하지 않아요`() async {
    let screen = Screen(Text("모음에 들지 않은 곳만 보기"))
    await #expect(throws: Screen.Problem.self) { try await screen.shows("들") }
    await #expect(throws: Screen.Problem.self) { try await screen.hides("들") }
    await #expect(throws: Screen.Problem.self) { try await screen.disables("모음에 들지 않은 곳만 보기") }
  }

  @Test
  func `적은 글에 가린 안내 글은 보인다고 하지 않아요`() async throws {
    @Bindable var log = log
    log.text = ""
    let screen = Screen(TextField("이름", text: $log.text, prompt: Text("이름을 적어요")))
    try await screen.shows("이름을 적어요")
    try await screen.type("바다", into: "이름을 적어요")
    try await screen.hides("이름을 적어요")
    await #expect(throws: Screen.Problem.self) { try await screen.shows("이름을 적어요") }
    try await screen.type("산", into: "이름을 적어요")
    #expect(log.text == "산")
  }

  @Test
  func `알림창이 떠 있어도 뒤에 남은 글자는 사라졌다고 하지 않아요`() async throws {
    let screen = Screen(Asking(log: log))
    try await screen.press("지우기")
    try await screen.shows("정말 지워요?")
    try await screen.hides("다 지우기")
    let problem = await #expect(throws: Screen.Problem.self) { try await screen.hides("첫 책") }
    #expect(problem?.description.contains("알림창이나 그 뒤에서") == true)
    try await screen.press("그만두기")
    try await screen.shows("첫 책")
    try await screen.hides("정말 지워요?")
  }

  @Test
  func `늦게 바뀌는 글자를 기다려요`() async throws {
    let screen = Screen(Slow(log: log))
    try await screen.press("저장")
    try await screen.shows("저장했어요")
    try await screen.hides("저장하는 중")
  }

  @Test
  func `화면이 사라지면 뷰의 일도 멈춰요`() async throws {
    var screen: Screen? = Screen(Text("시계").task {
      while !Task.isCancelled {
        log.ticks += 1
        try? await Task.sleep(for: .milliseconds(10))
      }
    })
    try await screen?.shows("시계")
    while log.ticks == 0 {
      await Task.yield()
    }
    screen = nil
    try await Task.sleep(for: .milliseconds(500))
    let ticks = log.ticks
    try await Task.sleep(for: .milliseconds(200))
    #expect(log.ticks == ticks)
  }

  @Test(arguments: Screen.Device.allCases)
  func `탭을 오가고, 연 화면의 막대에 늦게 나온 단추를 눌러요`(device: Screen.Device) async throws {
    let screen = Screen(Tabs(log: log), on: device)
    try await screen.shows("첫 책")
    try await screen.press("모음")
    try await screen.hides("첫 책")
    try await screen.press("여름")
    try await screen.press("고치기")
    try await screen.press("마치기")
    #expect(log.done == ["고치기", "마치기"])
    #if os(iOS)
    try await screen.press("모음", in: "여름")
    try await screen.hides("든 책")
    try await screen.shows("여름")
    #endif
    try await screen.press("책")
    try await screen.shows("첫 책")
    let problem = await #expect(throws: Screen.Problem.self) { try await screen.shows("책") }
    #expect(problem?.description.contains("탭의 이름으로만") == true)
  }

  @Test(arguments: Screen.Device.allCases)
  func `탭만 있고 내용이 비었으면 내용이 없다고 해요`(device: Screen.Device) async {
    let screen = Screen(TabView {
      Tab("책", systemImage: "book") { EmptyView() }
      Tab("모음", systemImage: "folder") { Text("여름") }
    }, on: device)
    await #expect(throws: Screen.Problem.self) { try await screen.showsContent() }
  }

  @Test
  func `화면을 가득 채운 지도에서 핀을 찾아 눌러요`() async throws {
    let screen = Screen(Map {
      Annotation("서점", coordinate: CLLocationCoordinate2D(latitude: 37.5, longitude: 127)) {
        Button("서점 보기", systemImage: "book") { log.done.append("서점") }
      }
    })
    try await screen.press("서점 보기")
    #expect(log.done == ["서점"])
  }

  private struct Asking: View {
    @Bindable var log: Log

    var body: some View {
      Text("첫 책")
      Button("지우기") { log.isOpen = true }
        .alert("정말 지워요?", isPresented: $log.isOpen) {
          Button("그만두기", role: .cancel) {}
        }
    }
  }

  private struct Slow: View {
    let log: Log

    var body: some View {
      Text(log.isOn ? "저장했어요" : "저장하는 중")
      Button("저장") {
        Task {
          try? await Task.sleep(for: .milliseconds(300))
          log.isOn = true
        }
      }
    }
  }

  private struct Tabs: View {
    let log: Log

    var body: some View {
      TabView {
        Tab("책", systemImage: "book") { Text("첫 책") }
        Tab("모음", systemImage: "folder") {
          NavigationStack {
            List { NavigationLink("여름") { Late(log: log) } }.navigationTitle("모음")
          }
        }
      }
    }
  }

  private struct Late: View {
    @State private var isLoaded = false
    let log: Log

    var body: some View {
      Text("든 책")
        .navigationTitle("여름")
        .toolbar {
          if isLoaded {
            Button(log.done.isEmpty ? "고치기" : "마치기") {
              log.done.append(log.done.isEmpty ? "고치기" : "마치기")
            }
          }
        }
        .task {
          try? await Task.sleep(for: .milliseconds(100))
          isLoaded = true
        }
    }
  }

  private struct Chain: View {
    @Bindable var log: Log

    var body: some View {
      VStack {
        Button("시작") { log.isOpen = true }
        Button("다음") { log.done.append("바탕") }
      }
      .sheet(isPresented: $log.isOpen, onDismiss: { log.isNextOpen = true }) {
        VStack {
          TextField("이름", text: $log.text)
          Button("다음") {
            log.done.append("첫째")
            log.isOpen = false
          }
        }
        .padding()
      }
      .sheet(isPresented: $log.isNextOpen) {
        Button("다음") { log.done.append("둘째") }.padding()
      }
    }
  }
}
