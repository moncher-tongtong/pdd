import Core
import Hello
import HelloInterface
import Testing

@MainActor
struct HelloButtonModelTests {
  @Test
  func `인사하면 인사말이 보여요`() {
    let model = HelloButtonModel(events: ConsoleEventLog())
    model.sayHello()
    #expect(model.greeting == Greeting(text: "Hello!"))
  }
}
