import PDDApi
import Testing
@testable import PDD

@MainActor
struct MapDeskTests {
  private let fake: FakeServer = .init()

  /// 기능이 `ids`인 맵을 받아요.
  private func receive(_ ids: [String], in desk: MapDesk) async throws {
    let map = Charted.MapPayload(value1: .fixture(features: ids))
    try fake.answer("getMap", with: Charted(problems: [], map: map))
    await desk.feed.refresh()
  }

  @Test
  func `접힌 묶음 안의 기능을 고르면 그 기능이 보이는 깊이까지 펼쳐요`() async throws {
    let desk = MapDesk(client: fake.client)
    try await receive(["a", "b", "c"], in: desk)
    desk.open(.line)
    desk.pick(.node("b"))
    #expect(desk.level == .feature)
    #expect(desk.feature?.id == "b")
  }

  @Test(arguments: [(MapPlaceKind.line, "l", Level.line), (.product, "p", .product)])
  func `제품군이나 제품에 붙은 자리를 고르면 그 묶음을 골라요`(
    kind: MapPlaceKind,
    id: String,
    level: Level,
  ) async throws {
    let desk = MapDesk(client: fake.client)
    try await receive(["a"], in: desk)
    desk.open(level)
    desk.pick(.node(kind.key(of: id)))
    #expect(desk.picked == .node(kind.key(of: id)))
  }

  @Test
  func `맵이 바뀌면 보던 자리를 지키고, 고른 것이 사라졌으면 고르지 않은 것으로 봐요`() async throws {
    let desk = MapDesk(client: fake.client)
    try await receive(["a", "b", "c"], in: desk)
    desk.pick(.node("b"))
    try await receive(["a", "b"], in: desk)
    #expect(desk.picked == .node("b"))
    try await receive(["a"], in: desk)
    #expect(desk.picked == nil)
  }

  @Test
  func `가리킨 것은 지금 깊이에 있고 고른 것이 없을 때만 짚어요`() async throws {
    let desk = MapDesk(client: fake.client)
    try await receive(["a", "b", "c"], in: desk)
    desk.hovered = .node("b")
    #expect(desk.lit == .node("b"))
    desk.open(.line)
    #expect(desk.lit == nil)
    desk.pick(.node("a"))
    desk.hovered = .node("b")
    #expect(desk.lit == .node("a"))
  }

  @Test
  func `차례로 고르면 처음 노드부터 시작하고 끝에서 멈춰요`() async throws {
    let desk = MapDesk(client: fake.client)
    try await receive(["a", "b"], in: desk)
    desk.step(by: 1)
    #expect(desk.picked == .node("a"))
    desk.step(by: -1)
    #expect(desk.picked == .node("a"))
    desk.step(by: 1)
    desk.step(by: 1)
    #expect(desk.picked == .node("b"))
  }

  @Test
  func `아이디어를 붙일 자리는 서버가 붙인 이름 그대로이고, 맵에 없는 것은 자리가 없어요`() async throws {
    let desk = MapDesk(client: fake.client)
    let place = MapPlace(kind: .init(value1: .feature), id: "a", label: "시작 › 환영 › 인사하기")
    try fake.answer("getMap", with: Charted(problems: [], places: [place]))
    await desk.feed.refresh()
    #expect(desk.place(.feature, "a") == place)
    #expect(desk.place(.product, "a") == nil)
  }

  @Test
  func `묶음을 비추면 안에 든 노드와 거기서 이어진 것까지 또렷해요`() {
    let shape = MapShape.fixture(
      boxes: [],
      nodes: ["a", "b", "c", "d"],
      bonds: [("a", "b"), ("c", "d")],
    )
    let light = Spotlight(on: .node("a"), in: shape)
    #expect(light.nodes == ["a", "b"])
    #expect(light.bonds == [[0]])
    let boxed = MapShape.fixture(boxes: ["box"], nodes: ["a", "b"], bonds: [])
    #expect(Spotlight(on: .node("box"), in: boxed).nodes == ["a", "b"])
  }
}
