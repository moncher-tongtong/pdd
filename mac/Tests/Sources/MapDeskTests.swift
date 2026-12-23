import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct MapDeskTests {
  private let source: FakeMap = .init(.fixture(features: ["a", "b", "c"]))

  /// 맵의 기능이 `count`개가 될 때까지 기다려요.
  private func wait(for desk: MapDesk, toHold count: Int) async {
    for await held in Observations({ desk.map?.features.count }) where held == count {
      break
    }
  }

  @Test
  func `접힌 묶음 안의 기능을 고르면 그 기능이 보이는 깊이까지 펼쳐요`() async {
    let desk = MapDesk(feed: MapFeed(source: source))
    let following = Task { await desk.feed.follow() }
    defer { following.cancel() }
    await wait(for: desk, toHold: 3)
    desk.open(.line)
    desk.pick(.node("b"))
    #expect(desk.level == .feature)
    #expect(desk.feature?.id == "b")
  }

  @Test
  func `맵이 바뀌면 보던 자리를 지키고, 고른 것이 사라졌으면 고르지 않은 것으로 봐요`() async {
    let desk = MapDesk(feed: MapFeed(source: source))
    let following = Task { await desk.feed.follow() }
    defer { following.cancel() }
    await wait(for: desk, toHold: 3)
    desk.pick(.node("b"))
    source.change(to: .fixture(features: ["a", "b"]))
    await wait(for: desk, toHold: 2)
    #expect(desk.picked == .node("b"))
    source.change(to: .fixture(features: ["a"]))
    await wait(for: desk, toHold: 1)
    #expect(desk.picked == nil)
  }

  @Test
  func `가리킨 것은 지금 깊이에 있고 고른 것이 없을 때만 짚어요`() async {
    let desk = MapDesk(feed: MapFeed(source: source))
    let following = Task { await desk.feed.follow() }
    defer { following.cancel() }
    await wait(for: desk, toHold: 3)
    desk.hovered = .node("b")
    #expect(desk.lit == .node("b"))
    desk.open(.line)
    #expect(desk.lit == nil)
    desk.pick(.node("a"))
    desk.hovered = .node("b")
    #expect(desk.lit == .node("a"))
  }

  @Test
  func `끊기면 까닭을 알리고 받아 둔 맵은 그대로 둬요`() async {
    let feed = MapFeed(source: source)
    let following = Task { await feed.follow() }
    defer { following.cancel() }
    for await charted in Observations({ feed.charted }) where charted != nil {
      break
    }
    source.cut(with: URLError(.networkConnectionLost))
    for await problem in Observations({ feed.problem }) where problem != nil {
      break
    }
    #expect(feed.charted?.map != nil)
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
