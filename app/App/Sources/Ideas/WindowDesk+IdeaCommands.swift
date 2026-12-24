import PDDApi

extension WindowDesk {
  /// 단계와 상관없이 나중에 올린 것부터예요.
  var ideaCommands: [PaletteCommand] {
    let ideas = (project.ideas.value ?? []).flatMap(\.ideas).sorted { $0.createdAt > $1.createdAt }
    let open = ideas.map { idea in
      PaletteCommand(
        id: "idea \(idea.id)",
        section: idea.stage.value1 == .settled ? .closedIdeas : .ideas,
        title: idea.label,
        detail: idea.stageLabel,
        glyph: .status(StatusGlyph(idea.stage.value1, label: idea.stageLabel)),
      ) { self.open(idea.id, on: .ideas) }
    }
    guard page == .ideas, let idea = ideas.first(where: { $0.id == trail.current.item }) else {
      return open
    }
    return commands(on: idea) + open
  }

  /// 연 아이디어에 지금 할 수 있는 일이에요.
  private func commands(on idea: Idea) -> [PaletteCommand] {
    let desk = project.ideaDesk
    let commands: [(action: IdeaDesk.Action, command: PaletteCommand)] = [
      (.confirm, PaletteCommand(
        id: "confirm",
        section: .now,
        title: "컨펌하기",
        glyph: .symbol("checkmark"),
        shortcut: "⇧⌘↩",
      ) { Task { await desk.confirm(idea) } }),
      (.join, PaletteCommand(
        id: "join",
        section: .now,
        title: "참여하기",
        glyph: .symbol("plus"),
      ) { Task { await desk.join(idea.id) } }),
      (.leave, PaletteCommand(
        id: "leave",
        section: .now,
        title: "참여 그만하기",
        glyph: .symbol("minus"),
      ) { Task { await desk.leave(idea.id) } }),
      (.edit, PaletteCommand(
        id: "edit",
        section: .now,
        title: "아이디어 수정",
        glyph: .symbol("pencil"),
        shortcut: "E",
      ) { desk.edits[idea.id] = Draft(idea) }),
      (.remove, PaletteCommand(
        id: "remove",
        section: .now,
        title: "아이디어 지우기",
        glyph: .symbol("trash"),
      ) { desk.removing = idea.id }),
    ]
    return commands.filter { idea.allows($0.action) }.map(\.command)
  }
}
