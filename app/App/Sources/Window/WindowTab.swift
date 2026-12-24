/// 탭 배치에서 고르는 탭이에요.
enum WindowTab: Hashable {
  case page(Page)
  case search

  static let pages: [Page] = [.decisions, .ideas, .requests, .features]

  /// 기능 맵은 기능 탭에서 함께 봐요.
  init(_ page: Page) {
    self = .page(page == .map ? .features : page)
  }
}
