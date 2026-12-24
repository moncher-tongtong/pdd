import Core

/// 남긴 이벤트를 순서대로 들고 있어요.
@MainActor
final class RecordedEvents: EventLog {
  private(set) var logged: [Event] = []

  func log(_ event: Event) {
    logged.append(event)
  }
}
