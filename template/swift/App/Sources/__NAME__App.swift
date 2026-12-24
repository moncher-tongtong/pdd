import Api
import Core
import Foundation
import Hello
import SwiftUI

@main
struct __NAME__App: App {
  @State private var model: ContentViewModel

  /// 원격 설정과 분석 도구를 이으면 `AllOnFlags`와 `ConsoleEventLog`를 그 구현으로 바꿔요.
  init() {
    let client = ApiClient(server: .server)
    let events = ConsoleEventLog()
    _model = State(initialValue: ContentViewModel(
      hello: HelloButtonModel(api: HTTPHelloApi(client: client), events: events),
      flags: AllOnFlags(),
    ))
  }

  var body: some Scene {
    WindowGroup {
      // 테스트는 볼 화면을 스스로 띄워요. 여기서도 띄우면 테스트가 보지 않은 화면까지 본 것으로 재고 서버도 불러요.
      if ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] == nil {
        ContentView(model: model)
      }
    }
  }
}
