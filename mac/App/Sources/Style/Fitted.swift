import SwiftUI

/// 본문 글자 옆에 놓는 것의 크기예요. 맥의 본문 글자(13pt)에 맞춰 적으면, 본문이 17pt인 iPhone과 iPad에서는 그만큼 커지고 글자를 키운 설정도 따라가요.
@propertyWrapper
struct Fitted: DynamicProperty {
  #if os(macOS)
  private static let ratio = 1.0
  #else
  private static let ratio = 17.0 / 13
  #endif

  @ScaledMetric private var size: Double

  init(wrappedValue: Double) {
    _size = ScaledMetric(wrappedValue: wrappedValue * Self.ratio, relativeTo: .body)
  }

  var wrappedValue: Double {
    size
  }
}
