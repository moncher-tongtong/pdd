/// 방금 만든 초대 코드와 그것을 받을 사람이에요.
struct Invitation: Hashable, Identifiable {
  let code: String
  /// 1970년부터 센 초예요.
  let expiresAt: Double
  let name: String

  var id: Self {
    self
  }
}
