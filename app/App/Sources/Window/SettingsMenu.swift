import SwiftUI

/// 앱 메뉴의 "설정"이에요. 프로젝트마다 팀과 계정이 달라서 앞에 있는 창 안에서 열어요.
struct SettingsMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace

  var body: some Commands {
    CommandGroup(replacing: .appSettings) {
      Button("설정…") { workspace?.go(to: .settings) }
        .keyboardShortcut(",")
        .disabled(workspace == nil)
    }
  }
}
