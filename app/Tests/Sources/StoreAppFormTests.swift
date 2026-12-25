import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct StoreAppFormTests {
  @Test
  func `적었다가 되돌리면 다른 사람이 바꾼 글이 보여요`() async throws {
    let feed = Feed<ReleaseSetting>([]) { .fixture(notes: "고쳤어요") }
    await feed.refresh()
    let window = try await ViewWindow(Page(feed: feed))
    let field = try #require(window.editors.first)
    window.window.makeFirstResponder(field)
    field.insertText("요", replacementRange: NSRange(location: 4, length: 0))
    try await window.settle()
    field.insertText("", replacementRange: NSRange(location: 4, length: 1))
    try await window.settle()
    feed.replace(with: .fixture(notes: "빨라졌어요"))
    try await window.settle()
    #expect(field.string == "빨라졌어요")
    window.window.close()
  }
}

private struct Page: View {
  let feed: Feed<ReleaseSetting>

  var body: some View {
    if let setting = feed.value {
      StoreAppForm(setting: setting, feed: feed, client: FakeServer().server.client(of: "shop"))
    }
  }
}

extension ReleaseSetting {
  fileprivate static func fixture(notes: String) -> Self {
    .init(notes: notes, exempt: false, apps: [])
  }
}
