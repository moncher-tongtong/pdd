import Api
import ApiTesting
import Core
import Hello
import Testing

@MainActor
struct HelloTests {
  private let api: FakeHelloApi = .init()
  private let events: RecordedEvents = .init()
  private let screen: Screen

  init() {
    screen = Screen(HelloButton(model: HelloButtonModel(api: api, events: events)))
  }

  @Test
  func `인사하면 인사말이 보여요`() async throws {
    api.onSayHello = { Greeting(text: "Hello!", count: 3) }
    try await screen.press("인사하기")
    try await screen.shows("Hello! 3번째 인사예요.")
    #expect(events.logged == [.helloSaid])
  }

  @Test
  func `인사하지 못하면 까닭이 보여요`() async throws {
    api.onSayHello = { throw ApiError(status: 500, message: "서버에 문제가 생겼어요.") }
    try await screen.press("인사하기")
    try await screen.shows("서버에 문제가 생겼어요.")
    #expect(events.logged.isEmpty)
  }
}
