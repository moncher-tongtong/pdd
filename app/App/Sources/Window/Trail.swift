/// 창에서 지나온 자리예요. 브라우저처럼 뒤로 갔다가 다시 앞으로 가요.
struct Trail {
  private(set) var current: Spot
  private var behind: [Spot] = []
  private var ahead: [Spot] = []

  init(at spot: Spot) {
    current = spot
  }

  /// 지금 자리부터 거꾸로 짚은, 지나온 자리예요.
  var latest: some Sequence<Spot> {
    [current] + behind.reversed()
  }

  var canGoBack: Bool {
    !behind.isEmpty
  }

  var canGoForward: Bool {
    !ahead.isEmpty
  }

  mutating func go(to spot: Spot) {
    guard spot != current else { return }
    behind.append(current)
    ahead = []
    current = spot
  }

  /// 지나온 자리로 남기지 않고 옮겨요. 목록의 것을 차례로 넘겨 봐도 뒤로 가면 목록이 나와요.
  mutating func swap(to spot: Spot) {
    current = spot
    if behind.last == spot {
      behind.removeLast()
    }
  }

  /// 더 볼 수 없는 프로젝트의 자리를 모두 지워요. 보고 있던 자리면 `spot`으로 옮겨요.
  mutating func forget(_ projects: Set<String>, leavingTo spot: Spot) {
    let isKept = { (spot: Spot) in spot.project.map { !projects.contains($0) } ?? true }
    if !isKept(current) {
      current = spot
    }
    // 사이에 있던 자리가 빠져서 같은 자리가 이어지면, 뒤로 가도 그대로 보여요.
    behind = distinct(behind.filter(isKept))
    ahead = distinct(ahead.filter(isKept))
  }

  /// 지금 자리에 닿을 때까지 이어진 같은 자리를 하나로 줄여요.
  private func distinct(_ spots: [Spot]) -> [Spot] {
    zip(spots, spots.dropFirst() + [current]).filter { $0 != $1 }.map(\.0)
  }

  mutating func goBack() {
    guard let spot = behind.popLast() else { return }
    ahead.append(current)
    current = spot
  }

  mutating func goForward() {
    guard let spot = ahead.popLast() else { return }
    behind.append(current)
    current = spot
  }
}
