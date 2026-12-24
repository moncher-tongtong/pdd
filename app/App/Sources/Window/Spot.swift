/// 창이 보고 있는 자리예요.
struct Spot: Hashable {
  let page: Page
  /// 어느 프로젝트의 자리인지예요. 결정할 일과 설정의 첫 자리는 어느 프로젝트의 것도 아니라서 없어요.
  let project: String?
  /// 연 아이디어나 요청의 id예요. 기능 화면이면 그 기능만 추려 보는 제품의 id이고, 설정이면 묶음의 이름이에요. 목록을 보고 있으면 없어요.
  /// 결정은 목록과 나란히 보여서 탭 배치에서만 적어요.
  let item: String?

  init(page: Page, project: String, item: String? = nil) {
    self.page = page
    self.project = page.isInProject || item != nil ? project : nil
    self.item = item
  }

  /// 탭 배치에서 연 결정이에요.
  var decision: Decision.ID? {
    guard page == .decisions, let project, let item else { return nil }
    return Decision.ID(project: project, id: item)
  }

  /// 탭 배치에서 목록 위로 밀려 들어오는 자리인지예요. 기능 화면은 같은 목록을 추려 볼 뿐이에요.
  var isPushed: Bool {
    item != nil && page != .features
  }
}
