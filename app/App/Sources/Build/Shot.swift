import CoreGraphics

/// 화면으로 확인할 규칙 하나가 보이게 검사하면서 찍은 화면이에요.
enum Shot {
  case taken(CGImage)
  /// 보여 줄 것이 없는 까닭이에요.
  case missing(String)
}
