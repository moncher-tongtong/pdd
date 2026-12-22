/// 이름 사슬이 가리키는 타입의 멤버예요.
struct Hit: Hashable, Comparable {
  let type: String
  let member: String

  var anchor: String {
    "\(type).\(member)"
  }

  static func < (lhs: Hit, rhs: Hit) -> Bool {
    (lhs.type, lhs.member) < (rhs.type, rhs.member)
  }
}
