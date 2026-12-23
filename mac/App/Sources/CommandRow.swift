import PDDApi
import SwiftUI

struct CommandRow: View {
  let command: DeskCommand

  var body: some View {
    HStack(spacing: 10) {
      if let symbol = command.symbol {
        Image(systemName: symbol).frame(width: 16).accessibilityHidden(true)
      }
      if case .open(let decision) = command {
        StatusGlyph(state: decision.state, progress: decision.progress).frame(width: 16)
      }
      Text(command.title)
      if case .open(let decision) = command {
        Text(decision.ask?.question ?? decision.topic).foregroundStyle(.tertiary)
      }
      Spacer()
      if let shortcut = command.shortcut {
        KeyHint(keys: shortcut)
      }
    }
    .lineLimit(1)
    .padding(.vertical, 2)
  }
}
