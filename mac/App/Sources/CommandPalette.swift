import SwiftUI

/// 적어서 찾는 명령 메뉴예요. 지금 할 수 있는 일과 모든 결정이 나와요.
struct CommandPalette: View {
  let desk: DecisionDesk
  @State private var text = ""
  @State private var highlighted: DeskCommand.ID?
  @FocusState private var isFocused: Bool
  @Environment(\.openSettings) private var openSettings

  private var commands: [DeskCommand] {
    desk.commands(matching: text)
  }

  var body: some View {
    VStack(spacing: 0) {
      TextField("명령이나 결정을 찾아요", text: $text)
        .textFieldStyle(.plain)
        .font(.title3)
        .focused($isFocused)
        .padding(16)
        .onSubmit { run(commands.first { $0.id == highlighted }) }
        .onKeyPress(.downArrow) { highlight(by: 1) }
        .onKeyPress(.upArrow) { highlight(by: -1) }
        .onKeyPress(.escape) {
          desk.showsCommands = false
          return .handled
        }
      Divider().overlay(Theme.hairline)
      ScrollViewReader { proxy in
        ScrollView {
          LazyVStack(spacing: 1) {
            ForEach(commands) { command in
              Button { run(command) } label: { CommandRow(command: command) }
                .buttonStyle(.quietRow(isSelected: command.id == highlighted))
            }
          }
          .padding(8)
        }
        .onChange(of: highlighted) { _, id in proxy.scrollTo(id) }
      }
      .frame(maxHeight: 320)
      .fixedSize(horizontal: false, vertical: true)
      .overlay {
        if commands.isEmpty {
          Text("찾은 것이 없어요").foregroundStyle(.tertiary)
        }
      }
    }
    .frame(width: 560)
    .glassEffect(in: .rect(cornerRadius: 18))
    .shadow(color: .black.opacity(0.25), radius: 30, y: 12)
    .padding(.top, 90)
    .background {
      Color.clear
        .contentShape(.rect)
        .frame(width: 10000, height: 10000)
        .gesture(TapGesture().onEnded { desk.showsCommands = false })
    }
    .transition(.scale(scale: 0.97, anchor: .top).combined(with: .opacity))
    .onAppear { isFocused = true }
    .onChange(of: text) { highlighted = text.isBlank ? nil : commands.first?.id }
  }

  private func highlight(by offset: Int) -> KeyPress.Result {
    let next = (commands.firstIndex { $0.id == highlighted } ?? -1) + offset
    if commands.indices.contains(next) {
      highlighted = commands[next].id
    }
    return .handled
  }

  private func run(_ command: DeskCommand?) {
    guard let command else { return }
    desk.showsCommands = false
    switch command {
    case .approve: Task { await desk.approve() }
    case .giveBack: desk.isGivingBack = true
    case .properties: desk.showsProperties.toggle()
    case .settings: openSettings()
    case .open(let decision): desk.show(decision)
    }
  }
}
