/// 새로 올리려고 적고 있는 것이에요.
struct Composing: Identifiable, Hashable {
  enum Kind: CaseIterable {
    /// 의견을 모아 컨펌해야 PRD가 되는 아이디어예요.
    case idea
    /// 아이디어를 거치지 않고 바로 PRD를 쓰는 작업이에요.
    case work
  }

  var kind: Kind
  /// 기능 맵에서 고른 자리예요.
  var place: MapPlace?

  /// 만들기 창은 하나예요. 아이디어와 작업을 바꿔도 창이 닫혔다가 다시 열리지 않아요.
  var id: String {
    "composing"
  }
}
