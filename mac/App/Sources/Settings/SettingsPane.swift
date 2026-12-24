import SwiftUI

/// 설정의 묶음 하나를 바꿔요.
struct SettingsPane: View {
  let section: SettingsSection
  let session: Session
  let workspace: Workspace
  @Environment(\.nearbyHost) private var nearbyHost
  @Narrow private var isNarrow

  var body: some View {
    FieldScroll {
      VStack(alignment: .leading, spacing: 20) {
        if workspace.arrangement == .sidebar {
          Text(section.title).font(.title.weight(.semibold))
        }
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
      .padding(.horizontal, isNarrow ? 20 : 36)
      .padding(.vertical, 24)
      .frame(maxWidth: .infinity)
    }
  }
}
