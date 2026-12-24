import PDDApi

typealias RequestAction = Components.Schemas.RequestAction

extension Request {
  /// 지금 이 요청에 할 수 있는 일이에요. 서버가 내놓지 않았으면 없어요.
  func action(_ kind: RequestAction) -> Components.Schemas.StatusActionDto? {
    actions.first { $0.kind.value1 == kind }
  }

  func allows(_ kind: RequestAction) -> Bool {
    action(kind).map { $0.blocked == nil } ?? false
  }
}
