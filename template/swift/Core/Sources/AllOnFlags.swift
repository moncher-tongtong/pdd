/// 원격 설정을 잇기 전에 쓰는 플래그예요. 모두 켜져 있어요.
public struct AllOnFlags: RemoteFlags {
  public init() {}

  public func isOn(_: Flag) -> Bool {
    true
  }

  public func refresh() async {}
}
