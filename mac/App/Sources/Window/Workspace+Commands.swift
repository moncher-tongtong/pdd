import Foundation

extension Workspace {
  /// 명령 메뉴에 보여 줄 묶음이에요. 적은 낱말이 모두 들어 있는 것만 남겨요.
  func commands(matching text: String) -> [ListGroup<PaletteCommand>] {
    let words = text.split(separator: " ")
    let all = decisionCommands + createCommands + goCommands + ideaCommands + requestCommands +
      featureCommands
    let found = all.filter { command in
      words.isEmpty ? command.section.isAlwaysShown : words.allSatisfy(command.mentions)
    }
    return PaletteCommand.Section.allCases.compactMap { section in
      let items = found.filter { $0.section == section }
      return items.isEmpty ? nil : ListGroup(title: section.title, items: items)
    }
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
}
