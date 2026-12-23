/// 이벤트를 남겨요. 앱이 쓰는 분석 도구는 이 프로토콜을 따르는 타입 하나로 감싸 App에서 넣어요.
@MainActor
public protocol EventLog {
  func log(_ event: Event)
}
