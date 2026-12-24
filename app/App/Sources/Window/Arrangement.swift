import SwiftUI

/// 창의 배치예요. 기기가 아니라 창의 크기가 정해요.
enum Arrangement {
  /// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
  case sidebar
  /// 아래의 탭에서 화면을 고르고, 연 것은 목록 위로 밀려 들어와요.
  case tabs

  /// 큰 iPhone을 눕히면 폭은 넓어도 높이가 모자라서 탭으로 둬요.
  init(width: UserInterfaceSizeClass?, height: UserInterfaceSizeClass?) {
    self = width == .compact || height == .compact ? .tabs : .sidebar
  }
}
