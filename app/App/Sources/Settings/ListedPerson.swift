/// 설정에 줄로 나오는 사람이에요. 프로젝트의 사람과 워크스페이스의 구성원, 조직의 모든 사람을 같은 줄로 보여 줘요.
protocol ListedPerson {
  var name: String { get }
  /// GitHub에서 쓰는 이름이에요. 아직 로그인한 적이 없으면 없어요.
  var login: String? { get }
  /// 로그인한 적이 있는지예요.
  var opened: Bool { get }
  var invitedUntil: Double? { get }
  /// 초대 코드를 만들어 줄 수 없는 까닭이에요.
  var blocked: String? { get }
  /// 운영자가 멈춰서 로그인하지 못하는 사람인지예요. 아니면 없어요.
  var suspended: Bool? { get }
  /// 빼거나 관리자에서 내릴 수 없는 까닭이에요.
  var kept: String? { get }
}
