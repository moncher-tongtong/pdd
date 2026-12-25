/// 읽는 규칙을 하나씩 건드리는 작은 앱이에요.
enum Fixture {
  static let path = "Shop/Sources/ShopApp.swift"

  static let app = #"""
    @main
    struct ShopApp: App {
      var body: some Scene {
        WindowGroup { HomeView() }
      }
    }

    struct ShopWidget: Widget {
      var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Left", provider: LeftProvider()) { entry in
          LeftView(left: entry.left)
        }
        .supportedFamilies([.systemSmall])
      }
    }

    struct LeftView: View {
      let left: Int

      var body: some View {
        Text("\(left)")
      }
    }

    struct HomeView: View {
      @State private var model: HomeModel = .init()

      var body: some View {
        VStack {
          if !model.failed {
            ItemList(model: model.items)
          } else {
            ErrorView(model: model.failure)
          }
          if model.canBuy {
            Button(action: model.buy) { Text("Buy") }
              .accessibilityLabel("Buy")
              .disabled(model.busy)
          }
          if let left = model.left.value {
            LeftView(left: left)
          }
          Button("Count") { model.count() }
            .disabled(model.counting.isRunning)
          if let problem = model.counting.problem {
            Text(problem)
          }
        }
        .onChange(of: scenePhase) { model.refresh() }
      }
    }

    struct ErrorView: View {
      let model: ErrorModel
      @Environment(\.openURL) private var openURL

      var body: some View {
        if let url = model.settingsURL {
          Button("Settings") {
            Event.settingsOpened.log()
            openURL(url)
          }
        }
      }
    }

    final class ErrorModel {
      var error: String?
      var settingsURL: URL? { URL(string: UIApplication.openSettingsURLString) }
    }

    enum Flag: String {
      case checkout

      var isOn: Bool { true }
    }

    enum Event: String {
      case bought = "item_bought"
      case settingsOpened = "settings_opened"
      case shared

      func log() {}
    }

    struct ItemList: View {
      let model: ItemModel

      var body: some View {
        Toggle("New only", isOn: Binding(get: { model.isNewOnly }, set: { isOn in
          Task { await model.show(newOnly: isOn) }
        }))
        .onChange(of: scenePhase) { model.reload() }
      }
    }

    final class ItemModel {
      var isNewOnly = false

      func reload() {}

      func show(newOnly: Bool) async {}
    }

    protocol Saving {
      func save()
    }

    struct Library: Saving {
      func save() {
        PHPhotoLibrary.shared().performChanges {}
      }
    }

    @Observable
    final class HomeModel {
      var busy = false
      let items: ItemModel = .init()
      let failure: ErrorModel = .init()
      private let library: any Saving = Library()
      let left: ApiLoad<Int> = .init()
      let counting = ApiAction()

      var failed: Bool { failure.error != nil }
      var canBuy: Bool { Flag.checkout.isOn }

      func refresh() {
        load()
      }

      private func load() {
        failure.error = nil
      }

      func count() {
        counting.run(reload: loadLeft) { api.count() }
      }

      private func loadLeft() {
        left.load { api.left() }
      }

      func buy() {
        busy = true
        library.save()
        Event.bought.log()
      }
    }
    """#

  static let tests = """
    struct StoreTests {
      @Test
      func `keeps order`() {}

      func helper() {}
    }

    extension StoreQA {
      func test_refunds_one() async throws {}
    }

    final class StoreQA: Scenario {
      func test_buys_one() async throws {}

      func helper() {}
    }
    """
}
