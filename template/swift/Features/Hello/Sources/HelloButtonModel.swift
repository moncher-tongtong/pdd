public import Api
public import Core
public import Observation

/// 서버에서 인사말을 받아 들고 있어요.
@MainActor
@Observable
public final class HelloButtonModel {
  public private(set) var greeting: Greeting?
  public private(set) var problem: String?
  public private(set) var isSaying = false
  @ObservationIgnored private let api: any HelloApi
  @ObservationIgnored private let events: any EventLog

  public init(api: any HelloApi, events: any EventLog) {
    self.api = api
    self.events = events
  }

  public func sayHello() async {
    isSaying = true
    defer { isSaying = false }
    do {
      greeting = try await api.sayHello()
      problem = nil
      events.log(Event.helloSaid)
    } catch {
      problem = error.message
    }
  }
}
