import PDDApi

extension Seat {
  /// 맡은 역할이면 내려놓고, 아니면 맡아요.
  mutating func toggle(_ role: String) {
    if let index = roles.firstIndex(of: role) {
      roles.remove(at: index)
    } else {
      roles.append(role)
    }
  }
}
