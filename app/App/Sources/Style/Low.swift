import SwiftUI

/// 높이가 모자란지예요. 눕힌 iPhone이 그래서 시트가 화면을 다 덮고, 자판이 올라오면 남는 자리가 얼마 없어요.
@propertyWrapper
struct Low: DynamicProperty {
  @Environment(\.verticalSizeClass) private var height

  var wrappedValue: Bool {
    height == .compact
  }
}
