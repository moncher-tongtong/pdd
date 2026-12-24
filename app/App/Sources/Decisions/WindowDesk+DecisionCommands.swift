extension WindowDesk {
  var decisionCommands: [PaletteCommand] {
    let open = (desk.decisions(in: .mine) + desk.decisions(in: .others)).map {
      openCommand($0, in: .decisions)
    } + desk.decisions(in: .closed).map { openCommand($0, in: .closedDecisions) }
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
    if let decision = visibleDesk.current {
      now += [
        PaletteCommand(
          id: "ask agent",
          section: .now,
          title: "AI에게 물어보기",
          glyph: .symbol("bubble.left.and.text.bubble.right"),
          shortcut: SidePanel.Kind.chat.keys,
        ) { self.toggleChat() },
        PaletteCommand(
          id: "open request",
          section: .now,
          title: "PRD 열기",
          detail: decision.label,
          glyph: .symbol(Page.requests.symbol),
          shortcut: "↩",
        ) { self.openRequest(of: decision) },
      ]
    }
    return now + open
  }

  func openRequest(of decision: Decision?) {
    if let decision {
      openRequest(decision.requestId, showing: .prd, in: decision.id.project)
    }
  }

  private func openCommand(
    _ decision: Decision,
    in section: PaletteCommand.Section,
  ) -> PaletteCommand {
    PaletteCommand(
      id: "decision \(decision.id.project) \(decision.id.id)",
      section: section,
      title: decision.label,
      detail: decision.ask?.question ?? decision.topic,
      glyph: .status(StatusGlyph(decision)),
    ) { self.open(decision.id) }
  }
}
