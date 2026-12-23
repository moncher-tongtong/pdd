import SwiftUI

/// AI의 말이에요. 한꺼번에 받은 글을 짧게 나눠 써서, 글이 이어서 늘어나는 것처럼 보여요.
struct AgentMessage: View {
  let text: String
  let isWriting: Bool
  @State private var written: String

  init(text: String, isWriting: Bool) {
    self.text = text
    self.isWriting = isWriting
    _written = State(initialValue: text)
  }

  var body: some View {
    MarkdownText(markdown: written, isWriting: isWriting)
      .task(id: text) {
        // AI가 말을 처음부터 다시 쓰기도 해서 같은 데까지만 남겨요.
        written = text.commonPrefix(with: written)
        while written.count < text.count {
          let rest = text.dropFirst(written.count)
          written += rest.prefix(max(1, rest.count / 6))
          do { try await Task.sleep(for: .milliseconds(16)) } catch { return }
        }
      }
  }
}
