import PDDApi

/// 대화에서 한 사람이 한 번에 한 말이에요.
struct ChatLine: Identifiable, Equatable {
  /// 대화의 몇 번째 말인지예요. 말은 뒤에만 붙어서 바뀌지 않아요.
  let id: Int
  let message: Components.Schemas.ChatMessageDto
  /// 보내고 있는 내 말이거나 AI가 쓰고 있는 말이에요.
  let isPending: Bool
}
