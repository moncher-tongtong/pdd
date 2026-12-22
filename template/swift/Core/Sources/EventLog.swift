import os

/// 이벤트를 남겨요. 앱이 쓰는 분석 도구는 이 프로토콜을 따르는 타입 하나로 감싸 App에서 넣어요.
@MainActor
public protocol EventLog {
  func log(_ event: Event)
}

/// 분석 도구를 잇기 전에 쓰는 기록이에요. 기기 로그에만 남겨요.
public struct ConsoleEventLog: EventLog {
  public init() {}

  public func log(_ event: Event) {
    Log.events.info("\(event.rawValue, privacy: .public)")
  }
}
