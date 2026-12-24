/// 결정할 일 하나에 내가 내는 결정이에요.
enum Ballot: Equatable {
  /// 올라온 그대로 받아들여요.
  case approve
  /// 물음의 답을 정해요.
  case answer(String)
  /// 까닭을 적어 AI에게 돌려보내요.
  case giveBack(reason: String)
}
