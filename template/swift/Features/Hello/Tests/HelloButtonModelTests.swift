import Api
import ApiTesting
import Core
import Hello
import Testing

@MainActor
struct HelloButtonModelTests {
  private let api: FakeHelloApi = .init()

  @Test
  func `인사하면 인사말이 보여요`() async {
    api.onSayHello = { Greeting(text: "Hello!", count: 3) }
    let model = HelloButtonModel(api: api, events: ConsoleEventLog())
    await model.sayHello()
    #expect(model.greeting == Greeting(text: "Hello!", count: 3))
    #expect(model.saying.problem == nil)
  }

  @Test
  func `인사말을 받지 못하면 까닭이 보여요`() async {
    api.onSayHello = { () async throws(ApiError) in
      throw ApiError(status: 500, message: "서버에 문제가 생겼어요.")
    }
    let model = HelloButtonModel(api: api, events: ConsoleEventLog())
    await model.sayHello()
    #expect(model.greeting == nil)
    #expect(model.saying.problem == "서버에 문제가 생겼어요.")
  }
}
