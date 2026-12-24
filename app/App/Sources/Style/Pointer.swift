import SwiftUI

/// 마우스가 있는 자리예요. 손가락으로 고르는 기기에는 늘 가리키고 있는 것이 없어서 비어 있어요.
@MainActor
enum Pointer {
  static var location: CGPoint? {
    #if os(macOS)
    NSEvent.mouseLocation
    #else
    nil
    #endif
  }
}
