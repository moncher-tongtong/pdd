/// 맵에서 고르거나 가리키는 것이에요.
enum MapTarget: Hashable {
  /// 노드나 묶음의 key예요.
  case node(String)
  /// 한 선으로 모인 결합의 번호예요.
  case bond([Int])
}
