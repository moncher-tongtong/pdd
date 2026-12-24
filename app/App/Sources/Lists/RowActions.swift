import SwiftUI

extension View {
  /// 줄을 열지 않고 하는 일이에요. 손가락으로 쓰는 기기에서 줄을 길게 누르거나 옆으로 밀면 나와요. 맥에서는 연 화면의 버튼과 단축키로 해요.
  func rowActions(@ContentBuilder actions: () -> some View) -> some View {
    #if os(macOS)
    self
    #else
    contextMenu(menuItems: actions).swipeActions(allowsFullSwipe: false, content: actions)
    #endif
  }

  /// `rowActions`가 붙은 줄을 담은 목록이에요. iOS 26에서는 옆으로 밀 수 없고 길게 눌러야 나와요.
  @ContentBuilder
  func swipesRows() -> some View {
    #if os(macOS)
    self
    #else
    if #available(iOS 27, *) {
      swipeActionsContainer()
    } else {
      self
    }
    #endif
  }
}
