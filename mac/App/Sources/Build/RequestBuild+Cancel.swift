import PDDApi

extension Components.Schemas.RequestBuildDto {
  /// 취소했지만 띄운 명령이 아직 다 꺼지지 않았어요.
  var isCanceling: Bool {
    doing != nil && !cancelable
  }
}
