import SwiftUI

/// 가로로 늘어놓을 자리가 모자란지예요. 창이 좁거나 글자를 아주 크게 키웠으면 옆에 놓던 것을 아래로 내려요.
@propertyWrapper
struct Narrow: DynamicProperty {
  @Environment(\.horizontalSizeClass) private var width
  @Environment(\.dynamicTypeSize) private var typeSize

  var wrappedValue: Bool {
    width == .compact || typeSize.isAccessibilitySize
  }
}
