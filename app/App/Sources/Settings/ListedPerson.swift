/// 설정에 줄로 나오는 사람이에요. 프로젝트의 사람과 워크스페이스의 구성원, 조직의 모든 사람을 같은 줄로 보여 줘요.
protocol ListedPerson {
  var name: String { get }
  var email: String? { get }
  /// 계정을 만들었는지예요.
  var opened: Bool { get }
  var invitedUntil: Double? { get }
  /// 초대 코드를 만들어 줄 수 없는 까닭이에요.
  var blocked: String? { get }
  /// 빼거나 관리자에서 내릴 수 없는 까닭이에요.
  var kept: String? { get }
}
