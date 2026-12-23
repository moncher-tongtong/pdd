import PDDApi

/// 기능 목록의 한 줄이에요.
struct FeatureEntry: Identifiable {
  let feature: Components.Schemas.RosterFeatureDto
  /// 기능의 규칙 가운데 가장 먼저 봐야 할 상태예요.
  let state: RuleState

  var id: String {
    feature.id
  }
}
