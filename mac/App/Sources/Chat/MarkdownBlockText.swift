import SwiftUI

/// 마크다운의 묶음 하나를 종류에 맞는 모양으로 그려요.
struct MarkdownBlockText: View {
  let block: MarkdownBlock

  var body: some View {
    let text = block.text.withCodeTinted
    switch block.kind {
    case .paragraph: Text(text)

    case .heading: Text(text).font(.headline).accessibilityAddTraits(.isHeader)

    case .quote:
      Text(text)
        .foregroundStyle(.secondary)
        .padding(.leading, 12)
        .overlay(alignment: .leading) { Theme.edge.frame(width: 2) }

    case .rule: Theme.hairline.frame(height: 1)

    case .code:
      ScrollView(.horizontal) {
        Text(String(block.text.characters).trimmingCharacters(in: .newlines))
          .font(.callout.monospaced())
          .padding(10)
      }
      .scrollIndicators(.never)
      .background(Theme.raised, in: .rect(cornerRadius: 8))
      .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(Theme.hairline) }

    case .tableRow:
      HStack(alignment: .firstTextBaseline, spacing: 10) {
        ForEach(block.cells) { cell in
          Text(cell.text.withCodeTinted).frame(maxWidth: .infinity, alignment: .leading)
        }
      }
      .overlay(alignment: .bottom) { Theme.hairline.frame(height: 1).offset(y: 5) }
    }
  }
}

extension AttributedString {
  /// 문장 안의 코드에 옅은 바탕을 깔아요.
  fileprivate var withCodeTinted: Self {
    var text = self
    for run in runs where run.inlinePresentationIntent?.contains(.code) == true {
      text[run.range].backgroundColor = Theme.selected
    }
    return text
  }
}
