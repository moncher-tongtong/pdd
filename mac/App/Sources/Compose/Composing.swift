/// 새로 올리려고 적고 있는 것이에요.
struct Composing: Identifiable, Hashable {
  enum Kind {
    /// 의견을 모아 컨펌해야 PRD가 되는 아이디어예요.
    case idea
    /// 아이디어를 거치지 않고 바로 PRD를 쓰는 작업이에요.
    case work
  }

  let kind: Kind
  /// 기능 맵에서 고른 자리예요.
  var place: MapPlace?

  var id: Self {
    self
  }
}
