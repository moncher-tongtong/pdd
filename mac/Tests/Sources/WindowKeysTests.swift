import AppKit
import SwiftUI
import Testing
@testable import PDD

@MainActor
struct WindowKeysTests {
  @MainActor
  private final class Heard {
    var keys: [Character] = []
    var text = ""
  }

  private struct Form: View {
    let heard: Heard
    @State private var text = ""

    var body: some View {
      TextField("할 말", text: Binding { text } set: {
        text = $0
        heard.text = $0
      })
    }
  }

  private let workspace: Workspace = .init(server: FakeServer().server)
  private let heard: Heard = .init()

  /// 듣는 키를 모두 받는 화면이에요. 어느 뷰가 먼저 창에 붙든 걸리게 창의 단축키 안쪽과 바깥쪽에서 모두 들어요.
  private func open() async throws -> ViewWindow {
    try await ViewWindow(
      Color.clear
        .onKey(hear)
        .modifier(WindowKeys(workspace: workspace))
        .onKey(hear)
    )
  }

  private func hear(_ key: KeyEquivalent) -> Bool {
    heard.keys.append(key.character)
    return true
  }

  @Test
  func `G 다음의 글자는 같은 글자를 듣는 화면이 있어도 갈 곳을 골라요`() async throws {
    let window = try await open()
    try await window.press("g")
    try await window.press("m")
    #expect(workspace.page == .map)
    try await window.press("m")
    #expect(heard.keys == ["m"])
  }

  @Test
  func `누르고 있거나 시트가 닫히는 동안 누른 ⌘Return은 뒤의 화면에 시키지 않아요`() async throws {
    let window = try await open()
    let listeners = KeyListeners()
    let early = try #require(window.event("\r", .command))
    NotificationCenter.default.post(name: NSWindow.didEndSheetNotification, object: window.window)
    #expect(listeners.handle(early))
    #expect(try listeners.handle(#require(window.event("\r", .command, isRepeat: true))))
    #expect(try !listeners.handle(#require(window.event("\r", .command))))
  }

  @Test
  func `⌘Return은 조합하던 글자까지 보내요`() async throws {
    let window = try await ViewWindow(Form(heard: heard))
    window.window.selectNextKeyView(nil)
    let field = try #require(window.window.firstResponder as? NSTextView)
    let end = NSRange(location: NSNotFound, length: 0)
    field.insertText("색을 바", replacementRange: end)
    field.setMarkedText(
      "꿔",
      selectedRange: NSRange(location: 1, length: 0),
      replacementRange: end,
    )
    #expect(heard.text == "색을 바")
    #expect(try !KeyListeners().handle(#require(window.event("\r", .command))))
    #expect(heard.text == "색을 바꿔")
  }

  @Test
  func `G 다음의 글자로 갈 곳이 없어도 화면의 단축키로 넘기지 않아요`() async throws {
    let window = try await open()
    try await window.press("g")
    try await window.press("e")
    #expect(heard.keys.isEmpty)
    try await window.press("e")
    #expect(heard.keys == ["e"])
  }
}
