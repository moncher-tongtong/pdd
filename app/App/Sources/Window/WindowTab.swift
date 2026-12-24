/// 탭 배치에서 고르는 탭이에요.
enum WindowTab: Hashable {
  case page(Page)
  case search

  static let pages: [Page] = [.decisions, .ideas, .requests, .features]

  /// 한 탭에서 제목 자리의 칸으로 바꿔 보는 화면이에요. 첫 화면이 탭의 이름이 돼요.
  static func views(in tab: Page) -> [(page: Page, title: String)] {
    switch tab {
    case .requests: [(.requests, "PRD"), (.release, "배포")]
    case .features: [(.features, "목록"), (.map, "맵")]
    default: []
    }
  }

  init(_ page: Page) {
    let tab = Self.pages.first { tab in Self.views(in: tab).contains { $0.page == page } }
    self = .page(tab ?? page)
  }
}
