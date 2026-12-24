import SwiftUI

extension ToolbarItemPlacement {
  /// 이름의 왼쪽이에요. iOS의 `.navigation`은 다른 화면에 가려진 채 만들어진 첫 화면에서 오른쪽으로 가요.
  static var leading: ToolbarItemPlacement {
    #if os(macOS)
    .navigation
    #else
    .topBarLeading
    #endif
  }
}
