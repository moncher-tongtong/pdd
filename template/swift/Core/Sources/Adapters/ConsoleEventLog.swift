import os

/// 분석 도구를 잇기 전에 쓰는 기록이에요. 기기 로그에만 남겨요.
public struct ConsoleEventLog: EventLog {
  public init() {}

  public func log(_ event: Event) {
    Log.events.info("\(event.rawValue, privacy: .public)")
  }
}
