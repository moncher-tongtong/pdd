import Foundation
import Testing
@testable import PDD

@MainActor
struct LastPlaceTests {
  @Test
  func `처음 여는 창만 마지막에 보던 자리로 돌아가고 되살린 창이 있으면 돌아가지 않아요`() throws {
    let name = "LastPlaceTests-\(UUID())"
    let defaults = try #require(UserDefaults(suiteName: name))
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = WindowPlace(project: "shop")
    LastPlace(defaults: defaults).remember(shop)
    let launched = LastPlace(defaults: defaults)
    #expect(launched.resumed() == shop)
    #expect(launched.resumed() == nil)
    let restored = LastPlace(defaults: defaults)
    restored.remember(shop)
    #expect(restored.resumed() == nil)
  }
}
