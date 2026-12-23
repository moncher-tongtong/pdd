import PDDApi

extension Workspace {
  var decisionCommands: [PaletteCommand] {
    let open = (desk.queue.decisions ?? []).map { decision in
      PaletteCommand(
        id: "decision \(decision.id)",
        section: .decisions,
        title: decision.label,
        detail: decision.ask?.question ?? decision.topic,
        glyph: .status(StatusGlyph(decision)),
      ) { self.open(decision.id, on: .decisions) }
    }
    guard let visibleDesk else { return open }
    var now = [PaletteCommand]()
    if visibleDesk.canApprove {
      now.append(PaletteCommand(
        id: "approve",
        section: .now,
        title: "이대로 확정하기",
        glyph: .symbol("checkmark"),
        shortcut: "⌘↩",
      ) { Task { await visibleDesk.approve() } })
    }
    if visibleDesk.canDecide {
      now.append(PaletteCommand(
        id: "giveBack",
        section: .now,
        title: "돌려보내기",
        glyph: .symbol("arrow.uturn.backward"),
        shortcut: "⌘⌫",
      ) { visibleDesk.isGivingBack = true })
    }
    return now + open
  }
}
