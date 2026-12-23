import PDDApi

extension Components.Schemas.IdeaDto {
  /// 보여 줄 일이 아니면 없어요. 보여 주지만 막혀 있으면 까닭이 들어 있어요.
  func action(_ kind: IdeaDesk.Action) -> Components.Schemas.IdeaActionDto? {
    actions.first { $0.kind.value1 == kind }
  }

  func allows(_ kind: IdeaDesk.Action) -> Bool {
    action(kind).map { $0.blocked == nil } ?? false
  }
}
