import SwiftUI

/// 적어서 찾는 명령 메뉴예요. 비어 있으면 지금 할 수 있는 일을, 적으면 결정과 아이디어, PRD, 기능까지 찾아요.
struct CommandPalette: View {
  let workspace: Workspace
  @State private var text = ""
  @State private var highlighted: PaletteCommand.ID?
  @FocusState private var isFocused: Bool

  var body: some View {
    let groups = workspace.commands(matching: text)
    let commands = groups.flatMap(\.items)
    let current = commands.first { $0.id == highlighted } ?? commands.first
    VStack(spacing: 0) {
      TextField("무엇을 할까요?", text: $text)
        .textFieldStyle(.plain)
        .font(.title3)
        .focused($isFocused)
        .padding(16)
        .onSubmit { run(current) }
        .onKeyPress(.downArrow) { highlight(by: 1, from: current, in: commands) }
        .onKeyPress(.upArrow) { highlight(by: -1, from: current, in: commands) }
        .onKeyPress(.escape) {
          workspace.showsCommands = false
          return .handled
        }
      Divider().overlay(Theme.hairline)
      ScrollViewReader { proxy in
        ScrollView {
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
                  .buttonStyle(.quietRow(isSelected: command.id == current?.id))
              }
            }
          }
          .padding(8)
        }
        .onChange(of: highlighted) { _, id in proxy.scrollTo(id) }
      }
      .frame(maxHeight: 360)
      .fixedSize(horizontal: false, vertical: true)
      if commands.isEmpty {
        Text("찾은 것이 없어요").foregroundStyle(.secondary).padding(.bottom, 24)
      }
    }
    .frame(width: 600)
    .glassEffect(in: .rect(cornerRadius: 18))
    .shadow(color: .black.opacity(0.25), radius: 30, y: 12)
    .padding(.top, 90)
    .background {
      Color.clear
        .contentShape(.rect)
        .frame(width: 10000, height: 10000)
        .gesture(TapGesture().onEnded { workspace.showsCommands = false })
    }
    .transition(.scale(scale: 0.97, anchor: .top).combined(with: .opacity))
    .onAppear { isFocused = true }
    .onChange(of: text) { highlighted = nil }
  }

  private func highlight(
    by offset: Int,
    from current: PaletteCommand?,
    in commands: [PaletteCommand],
  ) -> KeyPress.Result {
    let next = (commands.firstIndex { $0.id == current?.id } ?? 0) + offset
    if commands.indices.contains(next) {
      highlighted = commands[next].id
    }
    return .handled
  }

  private func run(_ command: PaletteCommand?) {
    guard let command else { return }
    workspace.showsCommands = false
    command.run()
  }
}
