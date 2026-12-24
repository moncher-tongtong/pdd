#if !os(macOS)
import SwiftUI

extension ToggleStyle where Self == DefaultToggleStyle {
  /// iPhone과 iPad에는 네모 칸이 없어서 스위치로 켜고 꺼요.
  static var checkbox: Self {
    .automatic
  }
}
#endif
