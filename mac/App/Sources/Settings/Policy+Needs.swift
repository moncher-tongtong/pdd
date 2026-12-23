import PDDApi

extension Policy {
  /// 이 역할을 맡은 사람 가운데 몇 명이 결정해야 하는지예요.
  func count(of role: String) -> Double {
    needs.first { $0.role == role }?.count ?? 0
  }

  /// 0명이 되면 그 역할은 결정하지 않아요.
  mutating func change(_ role: String, by offset: Double) {
    let count = count(of: role) + offset
    needs.removeAll { $0.role == role }
    if count > 0 {
      needs.append(.init(role: role, count: count))
    }
  }
}
