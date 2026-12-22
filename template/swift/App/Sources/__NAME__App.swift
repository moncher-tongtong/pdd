import Core
import Hello
import SwiftUI

@main
struct __NAME__App: App {
  @State private var model: ContentViewModel

  /// 원격 설정과 분석 도구를 이으면 `AllOnFlags`와 `ConsoleEventLog`를 그 구현으로 바꿔요.
  init() {
    let events = ConsoleEventLog()
    _model = State(initialValue: ContentViewModel(
      hello: HelloButtonModel(events: events),
      flags: AllOnFlags(),
    ))
  }

  var body: some Scene {
    WindowGroup {
      ContentView(model: model)
    }
  }
}
