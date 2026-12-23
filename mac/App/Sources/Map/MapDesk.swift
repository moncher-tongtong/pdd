import Observation
import PDDApi

/// 맵에서 무엇을 보고 있는지를 들고 있어요. 고른 것은 이름만 들고 있어서 맵을 새로 받아도 보던 자리를 지켜요.
@MainActor
@Observable
final class MapDesk {
  let feed: Feed<Charted>
  /// 코드에 있는 플래그가 원격에서 어떤 값인지예요. 바뀌어도 서버가 알리지 않아서 맵을 여는 때마다 받아요.
  let flags: Feed<Components.Schemas.FlagsDto>
  /// 코드에 있는 이벤트를 원격에서 센 값이에요.
  let metrics: Feed<Components.Schemas.MetricsDto>
  var hovered: MapTarget?
  var hoveredPart: String?
  var showsAllLinks = false
  private var chosenLevel: Level?
  private var chosen: MapTarget?
  private var chosenPart: String?

  init(server: Server) {
    let client = server.client
    feed = Feed([.map, .prd]) { try await client.getMap().ok.body.json }
    flags = Feed([.map]) { try await client.getFlags().ok.body.json }
    metrics = Feed([.map]) { try await client.getMetrics().ok.body.json }
  }

  var map: ProductMap? {
    feed.value?.map?.value1
  }

  var level: Level {
    chosenLevel ?? map?.opened.value1 ?? .feature
  }

  /// 고른 것이에요. 새로 받은 맵이나 지금 깊이에 없으면 고르지 않은 것으로 봐요.
  var picked: MapTarget? {
    shown(chosen)
  }

  /// 이어진 것까지 짚어 줄 것이에요. 고른 것이 있으면 다른 것을 가리켜도 그대로 둬요.
  var lit: MapTarget? {
    picked ?? shown(hovered)
  }

  /// 고른 것이 기능이면 그 기능이에요.
  var feature: Feature? {
    guard case .node(let key) = picked else { return nil }
    return map?.features.first { $0.id == key }
  }

  /// 고른 기능 안에서 고른 구성요소예요.
  var part: Part? {
    guard let feature else { return nil }
    return map?.parts.first { $0.id == chosenPart && $0.area == feature.id }
  }

  /// 아이디어나 작업을 붙일 자리예요. 이름은 서버가 붙여요.
  func place(_ kind: MapPlaceKind, _ id: String) -> MapPlace? {
    feed.value?.places?.first { $0.kind.value1 == kind && $0.id == id }
  }

  func open(_ level: Level) {
    chosenLevel = level
  }

  /// 지금 깊이에 보이지 않는 것을 고르면 그것이 보이는 깊이까지 펼쳐요.
  func pick(_ target: MapTarget?) {
    if let target, let map, !map.shape(at: level).holds(target) {
      chosenLevel = Level.allCases.first { map.shape(at: $0).holds(target) } ?? level
    }
    chosen = target
    chosenPart = nil
    hovered = nil
    hoveredPart = nil
  }

  func toggle(_ target: MapTarget) {
    pick(target == picked ? nil : target)
  }

  /// 지금 깊이의 노드를 차례로 골라요. 고른 노드가 없으면 처음 것부터예요.
  func step(by offset: Int) {
    let keys = map?.shape(at: level).nodes.map(\.card.key) ?? []
    let next = keys.firstIndex { picked == .node($0) }.map { $0 + offset } ?? 0
    if keys.indices.contains(next) {
      pick(.node(keys[next]))
    }
  }

  func togglePart(_ id: String) {
    chosenPart = id == part?.id ? nil : id
  }

  private func shown(_ target: MapTarget?) -> MapTarget? {
    guard let target, map?.shape(at: level).holds(target) == true else { return nil }
    return target
  }
}
