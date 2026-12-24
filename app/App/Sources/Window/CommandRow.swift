import SwiftUI

struct CommandRow: View {
  let command: PaletteCommand

  var body: some View {
    HStack(spacing: 10) {
      Group {
        switch command.glyph {
        case .symbol(let symbol): Image(systemName: symbol).accessibilityHidden(true)
        case .status(let glyph): glyph
        case .rule(let state): RuleGlyph(state: state)
        }
      }
      .foregroundStyle(.secondary)
      .glyphColumn(width: 18)
      NameRow {
        Text(command.title)
        Text(command.detail).foregroundStyle(.secondary)
      }
      Spacer()
      if command.waiting > 0 {
        RowCount(count: command.waiting)
          .accessibilityLabel("결정할 일 \(command.waiting)개")
      }
      if let shortcut = command.shortcut {
        KeyHint(keys: shortcut)
      }
    }
    .oneLine()
    .padding(.vertical, 2)
  }
}
