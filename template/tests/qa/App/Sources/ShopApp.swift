import Api
import Core
import Hello
import SwiftUI

@main
struct ShopApp: App {
  @UIApplicationDelegateAdaptor private var delegate: PushDelegate
  private let client: ApiClient = .init(server: .server)
  @State private var link = "없음"

  var body: some Scene {
    WindowGroup {
      if ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] == nil {
        TabView {
          Tab("인사", systemImage: "hand.wave") {
            ContentView(model: ContentViewModel(
              hello: HelloButtonModel(api: HTTPHelloApi(client: client), events: ConsoleEventLog()),
              flags: AllOnFlags(),
            ))
          }
          Tab("목록", systemImage: "list.bullet") { MemoList() }
          Tab("적기", systemImage: "square.and.pencil") { EveryField() }
          Tab("나머지", systemImage: "square.grid.2x2") {
            Bench(chat: HTTPChatApi(client: client), push: delegate.push, link: link)
          }
        }
        .onOpenURL { link = $0.absoluteString }
      }
    }
  }
}
