/// ``Facts``를 화면, 요소, 처리, 바깥 노드로 묶어 ``Structure``의 노드와 링크를 만들어요.
///
/// - `@main` App과 `Widget`이 entry예요. entry의 `body`가 만드는 뷰가 화면이에요.
/// - 화면이나 요소가 `navigationDestination`으로 띄우는 뷰도 화면이고, `sheet`로 띄우는 뷰는 위에 뜨는 화면이에요.
/// - 화면이 직접 만드는 버튼과 이 저장소의 뷰가 요소예요. 요소 안 뷰의 버튼은 그 요소에 묶어요.
/// - 버튼과 `onChange`, `onMove`, `onDelete`, `onSubmit`, `Binding`의 `set`이 부르는 뷰 밖 타입의 메서드가 처리예요.
///   처리가 부르는 다른 메서드는 그 처리에 묶어요. 요소 안 뷰가 부르는 것은 그 요소에 묶어요.
/// - 처리가 바꾸는 프로퍼티를 요소가 `if`나 `disabled`에서 읽으면 처리가 요소를 일으켜요.
/// - 뷰가 읽는 것이 뷰 밖 타입의 계산 프로퍼티면 그 프로퍼티가 읽는 것까지 따라가요.
/// - 프로퍼티의 타입이 프로토콜이고 그 프로토콜을 따르는 타입이 하나뿐이면 그 타입의 메서드로 따라가요.
/// - 처리가 사진 보관함을 쓰거나 버튼이 설정 앱을 열면 그 대상이 바깥 노드예요.
/// - 요소가 `if`에서, 처리가 본문에서 `Flag.이름`을 읽으면 그 원격 플래그로 끌 수 있어요. 요소는 놓인 화면이 꺼지면
///   함께 꺼져요. 그 밖의 노드는 들어오는 길이 모두 꺼지면 꺼져요. 꺼지는 노드에서 오거나 `if`로 감싼 길이 꺼지는 길이에요.
/// - 버튼의 동작이나 처리의 본문이 `Event.이름`을 쓰면 그 노드가 그 이벤트를 남겨요. 이벤트는 퍼지지 않아요.
final class Deriver {
  struct Trigger {
    let source: String
    let hit: Hit
    let when: String
    let gates: Set<String>
  }

  struct ViewCall {
    let source: String
    let hit: Hit
    let gates: Set<String>
  }

  let types: [String: Facts.TypeFacts]
  let order: [String]
  let conforming: [String: [String]]
  var nodes: [Structure.Node] = []
  var links: [Structure.Link] = []
  var flags: [String: Set<String>] = [:]
  var events: [String: Set<String>] = [:]
  var triggers: [Trigger] = []
  /// 뷰가 모델의 메서드를 부르는 모든 곳이에요. `.task`처럼 사용자가 시키지 않은 것은 링크로 내놓지 않지만, 플래그를 꺼도
  /// 처리로 들어오는 길이라 모아요.
  var viewCalls: [ViewCall] = []
  /// 노드로 들어오는 길마다 그 길을 감싼 플래그예요. 바깥 키가 노드이고 안쪽 키가 들어오는 쪽이에요.
  var ways: [String: [String: Set<String>]] = [:]
  /// 안에 있는 것을 이미 읽은 화면이에요. 화면끼리 서로 띄울 수 있어요.
  var filled: Set<String> = []
  /// 요소가 `if`와 `disabled`에서 읽는 멤버예요. 요소를 찾은 순서대로 둬요.
  var reads: [(anchor: String, hits: Set<Hit>)] = []

  init(_ facts: Facts) {
    order = facts.types.map(\.name)
    types = Dictionary(facts.types.map { ($0.name, $0) }) { first, _ in first }
    var conforming = [String: [String]]()
    for item in facts.types {
      for parent in item.inherits {
        conforming[parent, default: []].append(item.name)
      }
    }
    self.conforming = conforming
  }

  func derive() -> (nodes: [Structure.Node], links: [Structure.Link]) {
    addScreens()
    addProcesses()
    spreadFlags()
    for index in nodes.indices {
      if let own = events[nodes[index].anchor], !own.isEmpty {
        nodes[index].events = own.sorted()
      }
    }
    return (nodes, joinedLinks)
  }

  func addNode(_ anchor: String, _ kind: String, _ name: String, parent: String? = nil) {
    if !nodes.contains(where: { $0.anchor == anchor }) {
      nodes.append(Structure.Node(anchor: anchor, kind: kind, name: name, parent: parent))
    }
  }

  func addLink(
    _ from: String,
    _ target: String,
    _ kind: String,
    when: String? = nil,
    gates: Set<String> = [],
  ) {
    addWay(from, target, gates: gates)
    let link = Structure.Link(from: from, target: target, kind: kind, when: when)
    if !links.contains(link) {
      links.append(link)
    }
  }

  func addWay(_ from: String, _ target: String, gates: Set<String>) {
    ways[target, default: [:]][from] = ways[target]?[from]?.intersection(gates) ?? gates
  }

  /// 서버는 같은 두 노드를 같은 종류로 잇는 링크를 하나만 받아요.
  private var joinedLinks: [Structure.Link] {
    links.reduce(into: []) { joined, link in
      let same = joined.firstIndex {
        ($0.from, $0.target, $0.kind) == (link.from, link.target, link.kind)
      }
      if let same {
        joined[same].when = [joined[same].when, link.when].compactMap(\.self)
          .joined(separator: ", ")
      } else {
        joined.append(link)
      }
    }
  }

  private func spreadFlags() {
    var spread = [String: Set<String>]()
    var changed = true
    while changed {
      changed = false
      for node in nodes {
        let ways = node.parent.map { [$0: []] } ?? ways[node.anchor] ?? [:]
        // 서로 띄우는 화면은 상대의 플래그를 아직 모르면 그 길을 빼고 봐요.
        let known = ways.compactMap { source, gates in spread[source]?.union(gates) }
        if known.isEmpty, !ways.isEmpty {
          continue
        }
        let inherited = known.dropFirst().reduce(known.first ?? []) { $0.intersection($1) }
        let found = inherited.union(flags[node.anchor] ?? [])
        if spread[node.anchor] != found {
          spread[node.anchor] = found
          changed = true
        }
      }
    }
    for index in nodes.indices {
      if let found = spread[nodes[index].anchor], !found.isEmpty {
        nodes[index].flags = found.sorted()
      }
    }
  }
}
