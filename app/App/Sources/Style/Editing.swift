import SwiftUI

/// 글자를 적던 칸이 초점을 놓게 해요.
@MainActor
enum Editing {
  static func end() {
    #if os(macOS)
    NSApp.keyWindow?.makeFirstResponder(nil)
    #else
    // 받을 곳을 정하지 않으면 지금 적고 있는 칸이 받아요.
    UIApplication.shared.sendAction(
      #selector(UIResponder.resignFirstResponder),
      to: nil,
      from: nil,
      for: nil,
    )
    #endif
  }
}
