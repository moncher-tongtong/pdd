/// ``Facts``를 화면, 요소, 처리, 바깥 노드로 묶어 ``Structure``의 노드와 링크를 만들어요.
///
/// - `@main` App과 `Widget`이 entry예요. entry의 `body`가 만드는 뷰가 화면이에요.
/// - 화면이나 요소가 `navigationDestination`이나 `NavigationLink`로 띄우는 뷰도 화면이에요. `sheet`, `fullScreenCover`,
///   `popover`로 띄우는 뷰는 위에 뜨는 화면이에요. 띄우는 자리에 뷰의 헬퍼를 두면 헬퍼 안의 뷰가 띄우는 뷰예요. 다른 뷰와
///   나란히 놓거나 목록에 넣은 뷰는 띄우는 자리의 요소예요.
/// - 화면이 직접 만드는 버튼과 이 저장소의 뷰가 요소예요. 요소 안 뷰의 버튼은 그 요소에 묶어요.
/// - 버튼과 `onChange`, `onMove`, `onDelete`, `onSubmit`, `refreshable`, `Binding`의 `set`이 부르는 뷰 밖 타입의 메서드가
///   처리예요. 처리가 부르는 다른 메서드는 그 처리에 묶어요. 요소 안 뷰가 부르는 것은 그 요소에 묶어요.
/// - 처리가 바꾸는 프로퍼티를 요소가 `if`나 `disabled`에서 읽으면 처리가 요소를 일으켜요.
/// - 뷰가 읽는 것이 뷰 밖 타입의 계산 프로퍼티면 그 프로퍼티가 읽는 것까지 따라가요.
/// - 프로퍼티의 타입이 프로토콜이고 그 프로토콜을 따르는 타입이 하나뿐이면 그 타입의 메서드로 따라가요.
/// - 처리가 사진 보관함을 쓰거나 버튼이 설정 앱을 열면 그 대상이 바깥 노드예요.
/// - `Flag.이름`이 켜져야만 참인 `if` 안의 요소와, 본문에서 `Flag.이름`을 읽는 처리는 그 원격 플래그로 끌 수 있어요. 요소는
///   놓인 화면이 꺼지면 함께 꺼지고, 뷰의 헬퍼에 놓였으면 헬퍼를 쓰는 자리가 모두 꺼질 때 꺼져요. 그 밖의 노드는 들어오는
///   길이 모두 꺼지면 꺼져요. 꺼지는 화면이나 요소에서 오거나 `if`로 감싼 길이 꺼지는 길이에요. 끝까지 따라가지 못한 코드가
///   부르거나 띄우는 노드는 끌 수 있다고 하지 않아요.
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
  /// 화면과 요소가 모델의 메서드를 부르거나 이름으로 넘기는 모든 곳이에요. `.task`처럼 사용자가 시키지 않은 것은 링크로 내놓지
  /// 않지만, 플래그를 꺼도 처리로 들어오는 길이라 모아요.
  var viewCalls: [ViewCall] = []
  var ways: Ways = [:]
  /// 멤버와 프로퍼티의 이름이에요.
  let fields: [String: Set<String>]
  /// 프로퍼티에 적은 타입마다 푼 타입의 이름이에요. 풀지 못한 것은 `nil`로 남겨요.
  var storedNames: [String: String?] = [:]
  /// 쓰는 자리의 플래그까지 읽은 뷰의 멤버예요.
  var placed: [String: [Placed<Facts.Member>]] = [:]
  /// 부르는 자리를 모두 모은 뷰예요.
  var followed: Set<String> = []
  /// 안에 있는 것을 이미 읽은 화면이에요. 화면끼리 서로 띄울 수 있어요.
  var filled: Set<String> = []
  /// 멤버의 이름마다 그 멤버를 둔 뷰 밖 타입이에요.
  private(set) lazy var owners: [String: [String]] = Dictionary(
    grouping: types.values.filter { !isView($0.name) }
      .flatMap { type in type.members.map { (type.name, $0.name) } },
    by: \.1,
  ).mapValues { $0.map(\.0) }
  /// 다른 타입이 `HomeView.row(…)`처럼 부르는 멤버예요.
  private(set) lazy var outsideUses: Set<Hit> = Set(types.values.flatMap { type in
    type.members.flatMap(\.references).map(\.chain)
      .filter { $0.count == 2 && $0[0] != type.name && types[$0[0]] != nil }
      .map { Hit(type: $0[0], member: $0[1]) }
  })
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
    fields = types.mapValues { Set($0.properties.map(\.name)).union($0.members.map(\.name)) }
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
    ways.add(from, target, gates: gates)
    let link = Structure.Link(from: from, target: target, kind: kind, when: when)
    if !links.contains(link) {
      links.append(link)
    }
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
    for node in nodes {
      if let parent = node.parent {
        ways[node.anchor] = [parent: []]
      }
    }
    // 처리는 플래그가 꺼져도 불리고 본문의 일부만 건너뛸 수 있어서, 본문에서 읽은 플래그를 부르는 처리에 물려주지 않아요.
    let processes = Set(nodes.filter { $0.kind == "process" }.map(\.anchor))
    let spread = ways.spread(
      over: nodes.map(\.anchor),
      own: flags.filter { !processes.contains($0.key) },
    )
    for index in nodes.indices {
      let anchor = nodes[index].anchor
      let found = (spread[anchor] ?? []).union(flags[anchor] ?? [])
      if !found.isEmpty {
        nodes[index].flags = found.sorted()
      }
    }
  }
}
