import PDDServerApi
import SwiftUI

/// 설정의 묶음 하나를 바꿔요.
struct SettingsPane: View {
  let section: SettingsSection
  let session: Session
  let window: WindowDesk
  let project: ProjectDesk
  @Environment(\.nearbyHost) private var nearbyHost
  @Narrow private var isNarrow

  private var directory: Directory? {
    session.directory.value
  }

  var body: some View {
    FieldScroll {
      VStack(alignment: .leading, spacing: 20) {
        if window.arrangement == .sidebar {
          Text(section.title).font(.title.weight(.semibold))
        }
        switch section {
        case .account: AccountSettings(session: session)

        case .appearance: AppearanceSettings()

        case .notices: NoticeSettings()

        case .project:
          let shown = directory?.project(project.live.project)
          if let shown {
            ProjectSettings(project: shown, session: session)
          }
          MuteSettings(mute: project.mute)
          if let shown {
            LifecycleSettings(project: shown, lifecycle: project.lifecycle)
          }

        case .people: TeamSettings(project: project) {
            PeopleSettings(team: $0, desk: $1, project: project, session: session)
          }

        case .roles: TeamSettings(project: project) { RoleSettings(team: $0, desk: $1) }

        case .deciders: TeamSettings(project: project) { DeciderSettings(team: $0, desk: $1) }

        case .agent: AgentSettings(project: project)

        case .workspace: inWorkspace { WorkspaceNameSettings(workspace: $0, desk: $1) }

        case .members: inWorkspace {
            MembersSettings(workspace: $0, desk: $1, server: session.server.url)
          }

        case .organization: inOrganization {
            OrganizationNameSettings(organization: $0, desk: $1)
          }

        case .everyone: inOrganization {
            EveryoneSettings(organization: $0, desk: $1, server: session.server.url)
          }

        case .nearby:
          if let nearbyHost {
            NearbySettings(host: nearbyHost, session: session)
          }
        }
      }
      .frame(maxWidth: 640, alignment: .leading)
      .padding(.horizontal, isNarrow ? 20 : 36)
      .padding(.vertical, 24)
      .frame(maxWidth: .infinity)
    }
  }

  @ContentBuilder
  private func inWorkspace(
    @ContentBuilder rows: @escaping (Workspace, WorkspaceDesk) -> some View
  ) -> some View {
    if let id = directory?.workspace(of: project.live.project)?.id {
      WorkspaceSettings(id: id, session: session, rows: rows)
        // 보던 프로젝트를 옮기면 옮긴 워크스페이스를 새로 받아요.
        .id(id)
    }
  }

  @ContentBuilder
  private func inOrganization(
    @ContentBuilder rows: @escaping (Organization, OrganizationDesk) -> some View
  ) -> some View {
    if let id = directory?.organization?.value1.id {
      OrganizationSettings(id: id, session: session, rows: rows)
    }
  }
}
