import SwiftUI

/// 왼쪽에서 묶음을 고르고 오른쪽에서 바꿔요.
struct SettingsScreen: View {
  let session: Session
  let workspace: Workspace
  @Environment(\.nearbyHost) private var nearbyHost

  private var section: SettingsSection {
    workspace.trail.current.item.flatMap(SettingsSection.init) ?? .account
  }

  var body: some View {
    HStack(spacing: 0) {
      SettingsList(current: section, open: open).frame(width: 200)
      Theme.hairline.frame(width: 1).ignoresSafeArea()
      ScrollView {
        VStack(alignment: .leading, spacing: 20) {
          Text(section.title).font(.title.weight(.semibold))
          switch section {
          case .account: AccountSettings(session: session)

          case .appearance: AppearanceSettings()

          case .notices: NoticeSettings()

          case .people: TeamSettings(workspace: workspace) {
              PeopleSettings(team: $0, desk: $1, workspace: workspace)
            }

          case .roles: TeamSettings(workspace: workspace) { RoleSettings(team: $0, desk: $1) }

          case .deciders: TeamSettings(workspace: workspace) { DeciderSettings(team: $0, desk: $1) }

          case .agent: AgentSettings(workspace: workspace)

          case .nearby:
            if let nearbyHost {
              NearbySettings(host: nearbyHost, session: session, workspace: workspace)
            }
          }
        }
        .frame(maxWidth: 640, alignment: .leading)
        .padding(.horizontal, 36)
        .padding(.vertical, 24)
        .frame(maxWidth: .infinity)
      }
      .id(section)
    }
    .endsEditingOutside()
    .navigationTitle(section.title)
  }

  /// 묶음을 고르지 않고 설정에 들어오면 첫 묶음이 보여요. 첫 묶음을 다른 자리로 세면 뒤로 가도 그대로 보여요.
  private func open(_ section: SettingsSection) {
    if section == .account {
      workspace.go(to: .settings)
    } else {
      workspace.open(section.rawValue, on: .settings)
    }
  }
}
