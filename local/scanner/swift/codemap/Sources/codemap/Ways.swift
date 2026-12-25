/// 노드나 뷰의 멤버로 들어오는 길마다 그 길을 감싼 플래그예요. 바깥 키가 들어가는 곳이고 안쪽 키가 들어오는 쪽이에요.
typealias Ways = [String: [String: Set<String>]]

extension Ways {
  mutating func add(_ from: String, _ target: String, gates: Set<String>) {
    self[target, default: [:]][from] = self[target]?[from]?.intersection(gates) ?? gates
  }

  /// 플래그를 길을 따라 퍼뜨려서 곳마다 끌 수 있는 플래그를 모아요. 들어오는 길마다 있는 플래그만 물려받고, 길이 없으면
  /// `own`뿐이에요.
  func spread(over places: [String], own: [String: Set<String>] = [:]) -> [String: Set<String>] {
    var spread = [String: Set<String>]()
    var changed = true
    while changed {
      changed = false
      for place in places {
        let ways = self[place] ?? [:]
        // 서로 잇는 곳은 상대의 플래그를 아직 모르면 그 길을 빼고 봐요.
        let known = ways.compactMap { source, gates in spread[source]?.union(gates) }
        if known.isEmpty, !ways.isEmpty {
          continue
        }
        let inherited = known.dropFirst().reduce(known.first ?? []) { $0.intersection($1) }
        let found = inherited.union(own[place] ?? [])
        if spread[place] != found {
          spread[place] = found
          changed = true
        }
      }
    }
    return spread
  }
}
