import ApiTesting
import Core
import Hello
import Testing
@testable import __NAME__

@MainActor
struct FirstScreenTests {
  @Test(arguments: Flag.allCases.map { [$0] } + [Flag.allCases])
  func `원격에서 기능을 꺼도 첫 화면에 내용이 있어요`(off: [Flag]) async throws {
    let flags = FlagsWithout(off)
    let hello = HelloButtonModel(api: FakeHelloApi(), events: RecordedEvents())
    let model = ContentViewModel(hello: hello, flags: flags)
    let screen = Screen(ContentView(model: model))
    await model.refreshFlags()
    #expect(!off.contains(where: flags.isOn))
    try await screen.showsContent()
  }
}
