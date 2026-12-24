/// ``Facts``를 화면, 요소, 처리, 바깥 노드로 묶어 ``Structure``의 노드와 링크를 만들어요.
///
/// - `@main` App과 `Widget`이 entry예요. entry의 `body`가 만드는 뷰가 화면이에요.
/// - 화면이 직접 만드는 버튼과 이 저장소의 뷰가 요소예요. 요소 안 뷰의 버튼은 그 요소에 묶어요.
/// - 버튼과 `onChange`, `Binding`의 `set`이 부르는 뷰 밖 타입의 메서드가 처리예요. 처리가 부르는 다른 메서드는 그 처리에
///   묶어요. 요소 안 뷰의 `onChange`와 `Binding`은 그 요소에 묶어요.
/// - 처리가 바꾸는 프로퍼티를 요소가 `if`나 `disabled`에서 읽으면 처리가 요소를 일으켜요.
/// - 뷰가 읽는 것이 뷰 밖 타입의 계산 프로퍼티면 그 프로퍼티가 읽는 것까지 따라가요.
/// - 프로퍼티의 타입이 프로토콜이고 그 프로토콜을 따르는 타입이 하나뿐이면 그 타입의 메서드로 따라가요.
/// - 처리가 사진 보관함을 쓰거나 버튼이 설정 앱을 열면 그 대상이 바깥 노드예요.
/// - 요소가 `if`에서, 처리가 본문에서 `Flag.이름`을 읽으면 그 원격 플래그로 끌 수 있어요. 들어오는 길이
///   모두 꺼지는 노드에서 오면 그 노드도 함께 꺼져요.
/// - 버튼의 동작이나 처리의 본문이 `Event.이름`을 쓰면 그 노드가 그 이벤트를 남겨요. 이벤트는 퍼지지 않아요.
final class Deriver {
  struct Trigger {
    let source: String
    let hit: Hit
    let when: String
  }

  let types: [String: Facts.TypeFacts]
  let order: [String]
  let conforming: [String: [String]]
  var nodes: [Structure.Node] = []
  var links: [Structure.Link] = []
  var flags: [String: Set<String>] = [:]
  var events: [String: Set<String>] = [:]
  var triggers: [Trigger] = []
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
    return (nodes, links)
  }

  func addNode(_ anchor: String, _ kind: String, _ name: String, parent: String? = nil) {
    if !nodes.contains(where: { $0.anchor == anchor }) {
      nodes.append(Structure.Node(anchor: anchor, kind: kind, name: name, parent: parent))
    }
  }

  func addLink(_ from: String, _ target: String, _ kind: String, when: String? = nil) {
    let link = Structure.Link(from: from, target: target, kind: kind, when: when)
    if !links.contains(link) {
      links.append(link)
    }
  }

  private func spreadFlags() {
    var changed = true
    while changed {
      changed = false
      for node in nodes {
        let sources = links.filter { $0.target == node.anchor }.map { flags[$0.from] ?? [] }
        guard let first = sources.first else { continue }
        let inherited = sources.dropFirst().reduce(first) { $0.intersection($1) }
        if !inherited.isSubset(of: flags[node.anchor] ?? []) {
          flags[node.anchor, default: []].formUnion(inherited)
          changed = true
        }
      }
    }
    for index in nodes.indices {
      if let own = flags[nodes[index].anchor], !own.isEmpty {
        nodes[index].flags = own.sorted()
      }
    }
  }
}
