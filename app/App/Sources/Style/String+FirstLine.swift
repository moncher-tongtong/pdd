extension String {
  /// 까닭에 도구의 말이 이어져도 자리가 좁으면 이 줄만 보여 줘요.
  var firstLine: String {
    String(prefix { !$0.isNewline })
  }
}
