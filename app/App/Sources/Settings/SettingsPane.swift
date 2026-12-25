import PDDServerApi
import SwiftUI

/// 설정의 묶음 하나를 바꿔요.
struct SettingsPane: View {
  let section: SettingsSection
  let session: Session
  let place: WindowPlace
  /// 들어간 프로젝트가 없는 워크스페이스에서 열었으면 없어요. 그러면 프로젝트의 묶음도 없어요.
  let project: ProjectDesk?
  let showsTitle: Bool
  @Narrow private var isNarrow

  private var directory: Directory? {
    session.directory.value
  }

  var body: some View {
    FieldScroll {
      VStack(alignment: .leading, spacing: 20) {
        if showsTitle {
          Text(section.title).font(.title.weight(.semibold))
        }
        switch section {
        case .account: AccountSettings(session: session)

        case .appearance: AppearanceSettings()

        case .notices: NoticeSettings()

        case .mac:
          #if os(macOS)
          MacSettings()
          #endif

        case .project:
          inProject { project in
            let shown = directory?.project(project.live.project)
            if let shown {
              ProjectSettings(project: shown, session: session)
              ProjectMacSettings(project: shown)
              MapSyncSettings(sync: shown.mapSync)
            }
            MuteSettings(mute: project.mute)
            if let shown {
              LifecycleSettings(project: shown, lifecycle: project.lifecycle)
            }
          }

        case .people:
          inProject { project in
            TeamSettings(project: project) {
              PeopleSettings(team: $0, desk: $1, project: project, session: session)
            }
          }

        case .roles:
          inProject { TeamSettings(project: $0) { RoleSettings(team: $0, desk: $1) } }

        case .deciders:
          inProject { TeamSettings(project: $0) { DeciderSettings(team: $0, desk: $1) } }

        case .agent: inProject { AgentSettings(project: $0) }

        case .release: inProject { ReleaseSettings(project: $0) }

        case .workspace: inWorkspace { WorkspaceNameSettings(workspace: $0, desk: $1) }

        case .members: inWorkspace { MembersSettings(workspace: $0, desk: $1) }

        case .organization(let id): OrganizationSettings(id: id, session: session) {
            OrganizationNameSettings(organization: $0, desk: $1)
          }

        case .everyone(let id): OrganizationSettings(id: id, session: session) {
            EveryoneSettings(organization: $0, desk: $1)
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
  private func inProject(@ContentBuilder rows: (ProjectDesk) -> some View) -> some View {
    if let project {
      rows(project)
    }
  }

  @ContentBuilder
  private func inWorkspace(
    @ContentBuilder rows: @escaping (Workspace, WorkspaceDesk) -> some View
  ) -> some View {
    if let id = directory?.workspace(at: place)?.id {
      WorkspaceSettings(id: id, session: session, rows: rows)
        // 보던 프로젝트를 옮기면 옮긴 워크스페이스를 새로 받아요.
        .id(id)
    }
  }
}
