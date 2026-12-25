/// 명령 메뉴에서 고를 수 있는 것이에요.
struct PaletteCommand: Identifiable {
  /// 위에서부터 보여 줄 차례예요. 이름이 더 맞는 것이 든 묶음은 앞으로 와요.
  enum Section: CaseIterable {
    case now
    case create
    case go
    case projects
    case workspaces
    case decisions
    case ideas
    case requests
    case features
    case closedDecisions
    case closedIdeas
    case closedRequests
  }

  /// 찾는 말이 이름과 얼마나 맞는지예요. 앞의 것일수록 잘 맞아요.
  enum Closeness: Comparable {
    case same
    case leading
    case loose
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
  /// 거기서 나를 기다리는 결정의 수예요.
  var waiting = 0
  let run: @MainActor () -> Void
}

extension PaletteCommand.Section {
  var title: String {
    switch self {
    case .now: "지금 할 수 있는 일"
    case .create: "만들기"
    case .go: "이동"
    case .projects: "프로젝트"
    case .workspaces: "워크스페이스"
    case .decisions: Page.decisions.title
    case .ideas: Page.ideas.title
    case .requests: Page.requests.title
    case .features: Page.features.title
    case .closedDecisions: "끝난 결정"
    case .closedIdeas: "끝난 아이디어"
    case .closedRequests: "main에 합친 PRD"
    }
  }

  /// 이름이 더 맞아도 앞지르지 못하는 차례예요. 결정과 아이디어, PRD는 이름이 같아서, 이름만 보면 끝난 것이 앞을 채워요.
  var tier: Int {
    switch self {
    case .now: 0
    case .create,
         .go,
         .projects,
         .workspaces,
         .decisions,
         .ideas,
         .requests,
         .features: 1
    case .closedDecisions,
         .closedIdeas,
         .closedRequests: 2
    }
  }

  /// 하는 일은 늘 보여 주고, 여는 것은 많아서 찾을 때만 보여 줘요.
  var isAlwaysShown: Bool {
    switch self {
    case .now,
         .create,
         .go,
         .projects,
         .workspaces: true
    case .decisions,
         .ideas,
         .requests,
         .features,
         .closedDecisions,
         .closedIdeas,
         .closedRequests: false
    }
  }
}
