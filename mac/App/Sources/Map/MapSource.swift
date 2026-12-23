/// 맵을 받는 곳이에요.
protocol MapSource: Sendable {
  func charted() async throws -> Charted
  /// 이어졌을 때 한 번, 그 뒤로 맵이 바뀔 때마다 알려요. 끊기면 까닭을 던져요.
  func changes() -> AsyncThrowingStream<Void, any Error>
}
