import SwiftUI

extension ScrollGeometry {
  /// 맨 아래까지 남은 길이예요. 탭이나 적는 칸이 내용을 덮는 화면에서는 그만큼 더 내려가야 끝이에요.
  var below: Double {
    contentSize.height + contentInsets.bottom - visibleRect.maxY
  }
}
