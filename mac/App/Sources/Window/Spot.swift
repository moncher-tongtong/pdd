/// 창이 보고 있는 자리예요.
struct Spot: Hashable {
  let page: Page
  /// 연 아이디어나 요청의 id예요. 기능 화면이면 그 기능만 추려 보는 제품의 id이고, 설정이면 묶음의 이름이에요. 목록을 보고 있으면 없어요.
  var item: String?
}
