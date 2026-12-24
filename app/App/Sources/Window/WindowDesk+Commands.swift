import Foundation

extension WindowDesk {
  /// 명령 메뉴에 보여 줄 묶음이에요. 적은 낱말이 모두 들어 있는 것만 남기고, 이름이 잘 맞는 것부터 보여 줘요. 다른 워크스페이스는 이 창이 몰라서 받아요.
  func commands(
    matching text: String,
    workspaces: [PaletteCommand],
  ) -> [ListGroup<PaletteCommand>] {
    let words = text.split(separator: " ")
    let phrase = words.joined(separator: " ")
    let all = decisionCommands + createCommands + goCommands + projectCommands + workspaces +
      ideaCommands + requestCommands + featureCommands
    let found = all.filter { command in
      words.isEmpty ? command.section.isAlwaysShown : words.allSatisfy(command.mentions)
    }
    .map { (command: $0, closeness: $0.closeness(to: phrase)) }
    .sorted { $0.closeness < $1.closeness }
    return PaletteCommand.Section.allCases
      .compactMap { section in
        let items = found.filter { $0.command.section == section }
        return items.first.map { (section, $0.closeness, items.map(\.command)) }
      }
      .sorted { ($0.0.tier, $0.1) < ($1.0.tier, $1.1) }
      .map { section, _, commands in ListGroup(title: section.title, items: commands) }
  }

  private var createCommands: [PaletteCommand] {
    [
      PaletteCommand(
        id: "create idea",
        section: .create,
        title: "아이디어 올리기",
        glyph: .symbol(Page.ideas.symbol),
        shortcut: "C",
      ) { self.composing = Composing(kind: .idea) },
      PaletteCommand(
        id: "create work",
        section: .create,
        title: "작업 바로 시작",
        glyph: .symbol("hammer"),
      ) { self.composing = Composing(kind: .work) },
    ]
  }

  private var goCommands: [PaletteCommand] {
    Page.allCases.filter { $0 != page }.map { page in
      PaletteCommand(
        id: "go \(page)",
        section: .go,
        title: page.title,
        glyph: .symbol(page.symbol),
        shortcut: "G \(page.letter.uppercased())",
      ) { self.go(to: page) }
    }
  }
}

extension PaletteCommand {
  fileprivate func mentions(_ word: Substring) -> Bool {
    title.localizedStandardContains(word) || detail.localizedStandardContains(word)
  }

  fileprivate func closeness(to phrase: String) -> Closeness {
    guard let match = title.range(of: phrase, options: [.anchored, .caseInsensitive]) else {
      return .loose
    }
    return match.upperBound == title.endIndex ? .same : .leading
  }
}
