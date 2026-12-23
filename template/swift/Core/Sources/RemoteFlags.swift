/// 원격 플래그를 읽어요. 앱이 쓰는 원격 설정은 이 프로토콜을 따르는 타입 하나로 감싸 App에서 넣어요.
@MainActor
public protocol RemoteFlags {
  func isOn(_ flag: Flag) -> Bool
  /// 원격에서 새 값을 받아요. 받은 값은 다음 실행에도 남아야 해요.
  func refresh() async
}
