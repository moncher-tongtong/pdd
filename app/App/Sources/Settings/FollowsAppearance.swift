import SwiftUI

/// 설정에서 고른 밝기를 창이 뜰 때부터 따라요.
struct FollowsAppearance: ViewModifier {
  @AppStorage(Appearance.key) private var appearance: Appearance = .system

  func body(content: Content) -> some View {
    content.onChange(of: appearance, initial: true) { appearance.apply() }
  }
}
