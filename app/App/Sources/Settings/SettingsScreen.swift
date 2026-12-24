import SwiftUI

/// 왼쪽에서 묶음을 고르고 오른쪽에서 바꿔요. 탭 배치에서는 묶음의 목록만 보이고, 고른 묶음이 그 위로 밀려 들어와요.
struct SettingsScreen: View {
  let session: Session
  /// 설정을 연 자리예요.
  let place: WindowPlace
  /// 들어간 프로젝트가 없는 워크스페이스에서 열었으면 없어요.
  let project: ProjectDesk?
  let arrangement: Arrangement
  /// 연 묶음의 이름이에요.
  let opened: String?
  let open: (SettingsSection) -> Void

  private var groups: [(title: String, sections: [SettingsSection])] {
    guard let directory = session.directory.value else { return [] }
    return SettingsSection.groups(at: place, in: directory)
  }

  /// 더 볼 수 없게 된 묶음이면 없어요.
  private var section: SettingsSection? {
    groups.flatMap(\.sections).first { $0.id == opened }
  }

  var body: some View {
    Group {
      switch arrangement {
      case .sidebar:
        let section = section ?? .account
        HStack(spacing: 0) {
          ScrollView {
            SettingsList(groups: groups, current: section, open: open)
          }
          .frame(width: 200)
          Theme.hairline.frame(width: 1).ignoresSafeArea()
          pane(of: section).id(section)
        }
        .navigationTitle(section.title)

      case .tabs:
        if let section {
          pane(of: section).navigationTitle(section.title)
        } else {
          ScrollView {
            SettingsList(groups: groups, current: nil, open: open)
          }
          .navigationTitle(Page.settings.title)
        }
      }
    }
    .endsEditingOutside()
  }

  private func pane(of section: SettingsSection) -> some View {
    SettingsPane(
      section: section,
      session: session,
      place: place,
      project: project,
      showsTitle: arrangement == .sidebar,
    )
  }
}
