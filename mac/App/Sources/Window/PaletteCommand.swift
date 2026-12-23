/// 명령 메뉴에서 고를 수 있는 것이에요.
struct PaletteCommand: Identifiable {
  /// 위에서부터 보여 줄 차례예요.
  enum Section: CaseIterable {
    case now
    case create
    case go
    case decisions
    case ideas
    case requests
    case features
  }

  enum Glyph {
    case symbol(String)
    case status(StatusGlyph)
    case rule(RuleState)
  }

  let id: String
  let section: Section
  let title: String
  var detail = ""
  let glyph: Glyph
  var shortcut: String?
  let run: @MainActor () -> Void
}

extension PaletteCommand.Section {
  var title: String {
    switch self {
    case .now: "지금 할 수 있는 일"
    case .create: "만들기"
    case .go: "이동"
    case .decisions: Page.decisions.title
    case .ideas: Page.ideas.title
    case .requests: Page.requests.title
    case .features: Page.features.title
    }
  }

  /// 하는 일은 늘 보여 주고, 여는 것은 많아서 찾을 때만 보여 줘요.
  var isAlwaysShown: Bool {
    switch self {
    case .now,
         .create,
         .go: true
    case .decisions,
         .ideas,
         .requests,
         .features: false
    }
  }
}
