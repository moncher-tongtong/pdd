import SwiftUI

/// 마크다운으로 적은 글이에요.
struct MarkdownText: View {
  let markdown: String
  var isWriting = false

  var body: some View {
    VStack(alignment: .leading, spacing: 9) {
      ForEach(MarkdownBlock.blocks(of: markdown, isWriting: isWriting)) { block in
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          if block.depth > 0 {
            Text(block.marker ?? "")
              .monospacedDigit()
              .foregroundStyle(.secondary)
              .frame(minWidth: 16, alignment: .trailing)
              .padding(.leading, Double(block.depth - 1) * 20)
          }
          MarkdownBlockText(block: block)
        }
      }
    }
    .lineSpacing(4)
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
