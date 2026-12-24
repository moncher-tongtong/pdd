import PDDApi

extension Components.Schemas.IdeaDto {
  /// 보여 줄 일이 아니면 없어요. 보여 주지만 막혀 있으면 까닭이 들어 있어요.
  func action(_ kind: IdeaDesk.Action) -> Components.Schemas.IdeaActionDto? {
    actions.first { $0.kind.value1 == kind }
  }

  func allows(_ kind: IdeaDesk.Action) -> Bool {
    action(kind).map { $0.blocked == nil } ?? false
  }

  /// AI가 정리하지 못한 까닭이에요. 컨펌한 뒤에는 PRD에서 이어 가서 없어요.
  var trouble: String? {
    guard allows(.summarize) else { return nil }
    return problem ?? (summaryState.value1 == .stale ? "아이디어를 정리하지 못했어요." : nil)
  }
}
