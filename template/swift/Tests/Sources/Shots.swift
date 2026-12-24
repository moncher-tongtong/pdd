import Api
import ApiTesting
import Core
import Hello
import SwiftUI
@testable import __NAME__

/// 화면으로 확인할 규칙마다 그 규칙이 보이는 화면을 하나씩 둬요. 이름은 규칙의 id예요. `mise run test`가
/// `.build/shots/<id>.png`로 남겨요.
let shots: [Shot] = [
  Shot("hello-on-first-screen") {
    let api = FakeHelloApi()
    api.onSayHello = { Greeting(text: "Hello!", count: 3) }
    let hello = HelloButtonModel(api: api, events: ConsoleEventLog())
    await hello.sayHello()
    return ContentView(model: ContentViewModel(hello: hello, flags: AllOnFlags()))
  }
]
