public import Core
public import HelloInterface
public import Observation

/// 버튼을 누르면 보여 줄 인사말을 들고 있어요.
@MainActor
@Observable
public final class HelloButtonModel {
  public private(set) var greeting: Greeting?
  @ObservationIgnored private let events: any EventLog

  public init(events: any EventLog) {
    self.events = events
  }

  public func sayHello() {
    greeting = Greeting(text: "Hello!")
    events.log(Event.helloSaid)
  }
}
