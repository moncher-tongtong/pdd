extension Deriver {
  static let viewKinds: Set<String> = ["View", "UIViewRepresentable"]
  /// `pdd client`가 만드는 타입과 그 값을 바꾸는 메서드예요. 앱의 코드가 아니라서 읽지 않고, 들고 있는 프로퍼티를 상태로 봐요.
  static let apiStates = ["ApiLoad": "load", "ApiAction": "run"]

  /// 이름이 같은 멤버끼리 모으고 처음 나온 순서로 늘어놓아요.
  func members(of type: String) -> [Facts.Member] {
    let all = types[type]?.members ?? []
    var first = [String: Int]()
    for (index, member) in all.enumerated() where first[member.name] == nil {
      first[member.name] = index
    }
    return all.enumerated()
      .sorted { (first[$0.element.name] ?? 0, $0.offset) < (first[$1.element.name] ?? 0, $1.offset)
      }
      .map(\.element)
  }

  func bodies(of hit: Hit) -> [Facts.Member] {
    (types[hit.type]?.members ?? []).filter { $0.name == hit.member }
  }

  func isView(_ name: String) -> Bool {
    types[name].map { !Self.viewKinds.isDisjoint(with: $0.inherits) } ?? false
  }

  /// 타입 이름으로 풀어요. 프로토콜이고 따르는 타입이 하나뿐이면 그 타입이에요.
  private func stored(_ text: String) -> String? {
    guard let match = text.prefixMatch(of: /(?:(?:any|some)\s+)?([A-Za-z_][A-Za-z0-9_]*)/)
    else { return nil }
    let name = String(match.output.1)
    let only = types[name] == nil ? conforming[name] ?? [] : []
    return only.count == 1 ? only[0] : name
  }

  private func fields(_ type: String) -> Set<String> {
    guard let item = types[type] else { return [] }
    return Set(item.properties.map(\.name)).union(item.members.map(\.name))
  }

  /// 이름 사슬을 프로퍼티의 타입을 따라가며 풀어 마지막 이름이 어느 타입의 멤버인지 찾아요. `ApiLoad`와 `ApiAction`은 그것을 든
  /// 프로퍼티까지만 따라가요.
  func resolve(_ owner: String, _ chain: [String]) -> Hit? {
    var names = chain.first == "self" ? Array(chain.dropFirst()) : chain
    var current = owner
    if let first = names.first, types[first] != nil, !fields(owner).contains(first) {
      current = first
      names.removeFirst()
    }
    for (index, name) in names.enumerated() {
      guard fields(current).contains(name) else { return nil }
      if index == names.count - 1 {
        return Hit(type: current, member: name)
      }
      let property = types[current]?.properties.last { $0.name == name }
      guard let next = property?.type.flatMap(stored) else { return nil }
      if Self.apiStates[next] != nil {
        return Hit(type: current, member: name)
      }
      current = next
    }
    return nil
  }

  /// 이름 사슬이 `model.list.load`처럼 바꾸는 `ApiLoad`나 `ApiAction` 프로퍼티예요.
  func changedState(_ owner: String, _ chain: [String]) -> Hit? {
    guard let hit = resolve(owner, Array(chain.dropLast())) else { return nil }
    let property = types[hit.type]?.properties.last { $0.name == hit.member }
    let state = property?.type.flatMap(stored).flatMap { Self.apiStates[$0] }
    return state != nil && state == chain.last ? hit : nil
  }

  /// 이름 사슬이 부르는 뷰 밖 타입의 메서드예요.
  func calls(_ owner: String, _ chains: [[String]]) -> [Hit] {
    var found = [Hit]()
    for chain in chains {
      guard
        let hit = resolve(owner, chain),
        !isView(hit.type),
        !found.contains(hit)
      else { continue }
      if !bodies(of: hit).isEmpty {
        found.append(hit)
      }
    }
    return found
  }

  /// 이름 사슬이 가리키는 멤버의 본문이 쓰는 이름 사슬까지 이어서 모아요.
  func follow(_ owner: String, _ chains: [[String]]) -> [(owner: String, chain: [String])] {
    var seen = [(owner: String, chain: [String])]()
    var queue = chains.map { (owner: owner, chain: $0) }
    while !queue.isEmpty {
      let item = queue.removeFirst()
      if seen.contains(where: { $0 == item }) {
        continue
      }
      seen.append(item)
      if let hit = resolve(item.owner, item.chain), !isView(hit.type) {
        queue += bodies(of: hit).flatMap(\.uses).map { (owner: hit.type, chain: $0) }
      }
    }
    return seen
  }

  /// 이름 사슬에서 `Flag.이름`이나 `Event.이름`처럼 그 enum의 case를 쓴 것만 골라 이름을 모아요.
  func cases(of type: String, in chains: [[String]]) -> Set<String> {
    guard types[type]?.kind == "enum" else { return [] }
    let own = fields(type)
    return Set(
      chains.filter { $0.count > 1 && $0[0] == type && !own.contains($0[1]) }
        .map { $0[1] }
    )
  }
}
