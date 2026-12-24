import SwiftUI

/// 왼쪽에서 묶음을 고르고 오른쪽에서 바꿔요. 탭 배치에서는 묶음의 목록만 보이고, 고른 묶음이 그 위로 밀려 들어와요.
struct SettingsScreen: View {
  let session: Session
  let window: WindowDesk
  let project: ProjectDesk
  /// 연 묶음의 이름이에요.
  let opened: String?

  private var section: SettingsSection? {
    opened.flatMap(SettingsSection.init)
  }

  var body: some View {
    Group {
      switch window.arrangement {
      case .sidebar:
        let section = section ?? .account
        HStack(spacing: 0) {
          ScrollView {
            SettingsList(current: section, session: session, project: project, open: open)
          }
          .frame(width: 200)
          Theme.hairline.frame(width: 1).ignoresSafeArea()
          SettingsPane(section: section, session: session, window: window, project: project)
            .id(section)
        }
        .navigationTitle(section.title)

      case .tabs:
        if let section {
          SettingsPane(section: section, session: session, window: window, project: project)
            .navigationTitle(section.title)
        } else {
          ScrollView {
            SettingsList(current: nil, session: session, project: project) {
              window.open($0.rawValue, on: .settings)
            }
          }
          .navigationTitle(Page.settings.title)
        }
      }
    }
    .endsEditingOutside()
  }

  /// 묶음을 고르지 않고 설정에 들어오면 첫 묶음이 보여요. 첫 묶음을 다른 자리로 세면 뒤로 가도 그대로 보여요.
  private func open(_ section: SettingsSection) {
    if section == .account {
      window.go(to: .settings)
    } else {
      window.open(section.rawValue, on: .settings)
    }
  }
}
