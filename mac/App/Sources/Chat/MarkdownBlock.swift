import Foundation

/// 마크다운에서 읽은 문단이나 목록의 항목, 코드 묶음 하나예요.
struct MarkdownBlock: Identifiable {
  enum Kind {
    case paragraph
    case heading
    case code
    case quote
    case rule
    case tableRow
  }

  struct Cell: Identifiable {
    /// 표의 몇 번째 칸인지예요.
    let id: Int
    var text: AttributedString
  }

  private(set) var id = 0
  private(set) var kind: Kind = .paragraph
  /// 목록의 항목 앞에 놓을 번호나 점이에요. 한 항목의 둘째 문단부터는 없어요.
  private(set) var marker: String?
  /// 목록 안으로 몇 번 들어왔는지예요.
  private(set) var depth = 0
  private(set) var text: AttributedString
  /// 표의 줄이면 비어 있는 칸까지 모두 있어요.
  private(set) var cells: [Cell] = []
}

extension MarkdownBlock {
  /// 쓰고 있는 글은 아직 닫지 않은 굵은 글자와 코드를 닫힌 것으로 읽어요. 기호가 보였다가 사라지지 않아요.
  static func blocks(of markdown: String, isWriting: Bool) -> [Self] {
    if isWriting {
      let trimmed = markdown.trimmingCharacters(in: .whitespacesAndNewlines)
      for closing in ["**", "`"] {
        let closed = parsed(trimmed + closing)
        let shown = String(closed.characters).trimmingCharacters(in: .newlines)
        if !shown.hasSuffix(closing) {
          return blocks(in: closed)
        }
      }
    }
    return blocks(in: parsed(markdown))
  }

  private static func parsed(_ markdown: String) -> AttributedString {
    let options = AttributedString.MarkdownParsingOptions(
      interpretedSyntax: .full,
      failurePolicy: .returnPartiallyParsedIfPossible,
    )
    // 마크다운은 `**"안녕"**은`처럼 문장 부호 뒤에서 닫고 조사를 붙인 것을 굵은 글자로 읽지 않아요.
    // 폭이 없는 글자를 부호 뒤에 끼우면 읽어요.
    let markdown = markdown.replacing(/(\p{P})\*\*(?=\p{L})/) { "\($0.1)\u{2060}**" }
    return (try? AttributedString(markdown: markdown, options: options))
      ?? AttributedString(markdown)
  }

  private static func blocks(in parsed: AttributedString) -> [Self] {
    var blocks = [Self]()
    var markedItems = Set<Int>()
    for (intent, range) in parsed.runs[\.presentationIntent] {
      let components = intent?.components ?? []
      var block = Self(components, text: AttributedString(parsed[range]))
      if block.kind == .tableRow {
        var row = blocks.last?.id == block.id ? blocks.removeLast() : block
        row.write(block.text, at: components)
        block = row
      }
      if
        let item = components.first(where: \.isListItem),
        !markedItems.insert(item.identity).inserted
      {
        block.marker = nil
      }
      blocks.append(block)
    }
    return blocks
  }

  private mutating func write(
    _ text: AttributedString,
    at components: [PresentationIntent.IntentType],
  ) {
    for case .tableCell(let column) in components.map(\.kind) {
      cells[column].text = text
    }
  }

  /// `components`는 안쪽의 것부터예요.
  private init(_ components: [PresentationIntent.IntentType], text: AttributedString) {
    self.text = text
    id = components.first?.identity ?? 0
    var ordinal: Int?
    for component in components {
      switch component.kind {
      case .header: kind = .heading

      case .codeBlock: kind = .code

      case .blockQuote: kind = .quote

      case .thematicBreak: kind = .rule

      case .tableHeaderRow,
           .tableRow:
        kind = .tableRow
        id = component.identity

      case .listItem(let number):
        ordinal = number
        depth += 1

      case .orderedList:
        marker = marker ?? ordinal.map { "\($0)." }

      case .unorderedList:
        marker = marker ?? "•"

      case .table(let columns):
        cells = columns.indices.map { Cell(id: $0, text: "") }

      case .paragraph,
           .tableCell: break

      @unknown default: break
      }
    }
  }
}

extension PresentationIntent.IntentType {
  fileprivate var isListItem: Bool {
    if case .listItem = kind { true } else { false }
  }
}
