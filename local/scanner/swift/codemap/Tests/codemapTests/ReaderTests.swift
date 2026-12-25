import Testing
@testable import codemap

struct ReaderTests {
  private let structure: Structure = Reader.structure(
    sources: [(Fixture.path, Fixture.app)],
    tests: [
      ("Tests/StoreTests.swift", Fixture.tests),
      (
        "Server/src/store.spec.ts",
        "describe('StoreServerTests', () => {\n  it('순서를 지켜요', () => {});\n});",
      ),
    ],
  )

  private var kinds: [String: String] {
    Dictionary(structure.nodes.map { ($0.anchor, $0.kind) }) { first, _ in first }
  }

  private var flags: [String: [String]] {
    Dictionary(structure.nodes.map { ($0.anchor, $0.flags ?? []) }) { first, _ in first }
  }

  private func line(of text: String) -> Int {
    Fixture.app.split(separator: "\n", omittingEmptySubsequences: false)
      .firstIndex { $0.contains(text) }.map { $0 + 1 } ?? 0
  }

  private func places(_ signals: [Structure.Signal]) -> [String: [String]] {
    Dictionary(uniqueKeysWithValues: signals.map { signal in
      ("\(signal.name)=\(signal.key)", signal.uses.map { "\($0.file):\($0.line)" })
    })
  }

  private func links(_ from: String, _ target: String, _ kind: String) -> Bool {
    structure.links.contains { $0.from == from && $0.target == target && $0.kind == kind }
  }

  @Test
  func `앱이 만드는 뷰가 화면이고 그 안의 버튼과 뷰가 요소예요`() {
    #expect(kinds["ShopApp"] == "entry")
    #expect(kinds["HomeView"] == "screen")
    #expect(kinds["HomeView>Button(Buy)"] == "element")
    #expect(kinds["HomeView>ErrorView"] == "element")
    #expect(kinds["HomeView>ItemList"] == "element")
    #expect(kinds["ErrorView>Button(Settings)"] == nil)
  }

  @Test(arguments: [
    (#"count == 0 ? "Add" : count > 9 ? "Full" : "Add more""#, "Add/Full/Add more"),
    (#"isNew ? "Make" : name"#, "Button"),
    (#"isNew ? "\(count)" : "\(name)""#, "Button"),
  ])
  func `라벨이 갈라지는 버튼은 라벨을 모두 이름으로 써요`(label: String, name: String) {
    let source = """
      @main struct A: App { var body: some Scene { WindowGroup { Home() } } }
      struct Home: View { var body: some View { Button(\(label)) {} } }
      """
    let structure = Reader.structure(sources: [("App/Sources/A.swift", source)], tests: [])
    #expect(structure.nodes.last?.name == name)
  }

  @Test
  func `위젯도 앱처럼 들어오는 곳이고 위젯이 만드는 뷰가 화면이에요`() {
    #expect(kinds["ShopWidget"] == "entry")
    #expect(kinds["LeftView"] == "screen")
    #expect(links("ShopWidget", "LeftView", "navigate"))
  }

  @Test
  func `버튼과 onChange가 부르는 메서드가 처리예요`() {
    #expect(links("HomeView>Button(Buy)", "HomeModel.buy", "trigger"))
    #expect(links("HomeView", "HomeModel.refresh", "trigger"))
    #expect(kinds["HomeModel.load"] == nil)
  }

  @Test
  func `요소 안 뷰의 onChange는 그 요소가 처리를 일으켜요`() {
    #expect(links("HomeView>ItemList", "ItemModel.reload", "trigger"))
  }

  @Test
  func `토글이 Binding으로 부르는 메서드도 처리예요`() {
    let link = structure.links.first { $0.target == "ItemModel.show" }
    #expect(link?.from == "HomeView>ItemList")
    #expect(link?.when == "model.isNewOnly 값이 바뀌면")
  }

  @Test
  func `처리가 바꾸는 상태를 읽는 요소를 처리가 일으켜요`() {
    #expect(links("HomeModel.refresh", "HomeView>ItemList", "trigger"))
    #expect(links("HomeModel.refresh", "HomeView>ErrorView", "trigger"))
    #expect(links("HomeModel.buy", "HomeView>Button(Buy)", "trigger"))
  }

  @Test
  func `서버에서 받은 값과 시킨 일을 읽는 요소도 그것을 바꾸는 처리가 일으켜요`() {
    #expect(links("HomeModel.count", "HomeView>LeftView", "trigger"))
    #expect(links("HomeModel.count", "HomeView>Button(Count)", "trigger"))
    #expect(!links("HomeModel.buy", "HomeView>LeftView", "trigger"))
  }

  @Test
  func `사진 보관함과 설정 앱은 바깥 노드예요`() {
    #expect(kinds["Photos"] == "external")
    #expect(kinds["Settings"] == "external")
    #expect(links("HomeModel.buy", "Photos", "data"))
    #expect(links("HomeView>ErrorView", "Settings", "navigate"))
  }

  @Test
  func `뷰가 읽는 계산 프로퍼티는 그 프로퍼티가 읽는 것까지 따라가요`() {
    #expect(links("HomeModel.refresh", "HomeView>ErrorView", "trigger"))
    #expect(links("HomeView>ErrorView", "Settings", "navigate"))
  }

  @Test
  func `프로토콜로 받은 프로퍼티는 하나뿐인 구현으로 따라가요`() {
    #expect(links("HomeModel.buy", "Photos", "data"))
  }

  @Test
  func `플래그를 읽는 요소와 그 요소에서만 오는 노드는 끌 수 있어요`() {
    #expect(flags["HomeView>Button(Buy)"] == ["checkout"])
    #expect(flags["HomeModel.buy"] == ["checkout"])
    #expect(flags["Photos"] == ["checkout"])
    #expect(flags["HomeModel.refresh"] == [])
    #expect(flags["HomeView"] == [])
  }

  @Test
  func `버튼의 동작과 처리의 본문이 쓰는 이벤트를 그 노드가 남겨요`() {
    let events = Dictionary(structure.nodes.map { ($0.anchor, $0.events ?? []) }) { first, _ in
      first
    }
    #expect(events["HomeModel.buy"] == ["bought"])
    #expect(events["HomeView>ErrorView"] == ["settingsOpened"])
    #expect(events["HomeView>Button(Buy)"] == [])
  }

  @Test
  func `플래그와 이벤트의 원격 키와 코드에서 쓴 곳을 줄로 찾아요`() {
    #expect(places(structure.flags) == [
      "checkout=checkout": ["\(Fixture.path):\(line(of: "Flag.checkout"))"]
    ])
    #expect(places(structure.events) == [
      "bought=item_bought": ["\(Fixture.path):\(line(of: "Event.bought"))"],
      "settingsOpened=settings_opened": ["\(Fixture.path):\(line(of: "Event.settingsOpened"))"],
      "shared=shared": [],
    ])
  }

  @Test
  func `Swift와 서버의 테스트를 스위트와 이름으로 함께 찾아요`() {
    #expect(structure.tests == [
      "StoreTests/keeps order",
      "StoreQA/test_refunds_one",
      "StoreQA/test_buys_one",
      "StoreServerTests/순서를 지켜요",
    ])
  }
}
