import PDDApi

extension Decision {
  /// 필요한 결정 가운데 모인 몫이에요. 0부터 1까지예요.
  var progress: Double {
    let count = needs.reduce(0) { $0 + $1.count }
    return count == 0 ? 0 : needs.reduce(0) { $0 + $1.done } / count
  }
}
