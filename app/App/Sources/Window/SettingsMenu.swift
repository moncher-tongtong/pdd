import SwiftUI

extension FocusedValues {
  /// 들어간 프로젝트가 없는 워크스페이스의 설정이 떠 있는지예요. 그 창에는 `WindowDesk`가 없어요.
  @Entry var showsEntrySettings: Binding<Bool>?
}

/// 앱 메뉴의 "설정"이에요. 프로젝트마다 팀이 달라서 앞에 있는 창 안에서 열어요.
struct SettingsMenu: Commands {
  @FocusedValue(WindowDesk.self) private var window
  @FocusedBinding(\.showsEntrySettings) private var showsEntrySettings

  var body: some Commands {
    CommandGroup(replacing: .appSettings) {
      Button("설정…") {
        window?.go(to: .settings)
        showsEntrySettings = true
      }
      .keyboardShortcut(",")
      .disabled(window == nil && showsEntrySettings == nil)
    }
  }
}
