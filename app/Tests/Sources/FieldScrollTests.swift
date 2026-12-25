import AppKit
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct FieldScrollTests {
  @Test
  func `적는 칸이 커져도 적는 줄이 화면에 보여요`() async throws {
    let window = try await ViewWindow(Page())
    let field = try #require(window.editors.first)
    window.window.makeFirstResponder(field)
    try await window.settle()
    for line in 1 ... 12 {
      field.insertText("\n\(line)", replacementRange: field.selectedRange())
      try await window.settle()
      let last = NSRange(location: field.string.utf16.count - 1, length: 1)
      let typed = window.window
        .convertFromScreen(field.firstRect(forCharacterRange: last, actualRange: nil))
      let shown = try #require(window.window.contentView).bounds
      #expect(!typed.isEmpty && shown.contains(typed), "\(line)번째 줄: \(typed)")
    }
    window.window.close()
  }
}

/// 적는 칸이 창의 맨 아래에 있는 화면이에요.
private struct Page: View {
  @State private var text = ""

  var body: some View {
    FieldScroll {
      VStack {
        Color.clear.frame(height: 700)
        ProseField(title: "글", prompt: "", text: $text, lines: 2 ... 8, lineHeight: 19).fieldBox()
      }
    }
  }
}
