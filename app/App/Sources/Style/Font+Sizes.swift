import SwiftUI

/// 이름 붙은 글자 크기에 맞는 것이 맥에 없는 자리예요. 다른 기기에서는 글자를 키운 설정을 따라가요.
extension Font {
  #if os(macOS)
  /// 연 것의 이름이에요.
  static let heading = system(size: 24, weight: .semibold)
  /// 새로 올릴 것의 이름을 적는 칸이에요.
  static let naming = system(size: 18, weight: .semibold)
  static let code = system(size: 12, design: .monospaced)
  #else
  static let heading = title.weight(.semibold)
  static let naming = title3.weight(.semibold)
  static let code = footnote.monospaced()
  #endif
}
