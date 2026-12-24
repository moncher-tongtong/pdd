import SwiftUI

/// 명령을 묶음별로 늘어놓아요.
struct CommandList: View {
  let groups: [ListGroup<PaletteCommand>]
  let highlighted: PaletteCommand.ID?
  let run: (PaletteCommand) -> Void

  var body: some View {
    LazyVStack(alignment: .leading, spacing: 1) {
      ForEach(groups) { group in
        Text(group.title)
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .padding(.horizontal, 8)
          .padding(.top, 8)
          .padding(.bottom, 2)
        ForEach(group.items) { command in
          Button { run(command) } label: { CommandRow(command: command) }
            .buttonStyle(.quietRow(isSelected: command.id == highlighted))
        }
      }
    }
    .padding(8)
  }
}
