import PDDServerApi
import SwiftUI

/// 다른 워크스페이스로 가는 길이에요.
@MainActor
struct WorkspaceOpener: DynamicProperty {
  @Environment(Notifier.self) private var notifier
  private let open: ProjectOpener = .init()

  /// 그 워크스페이스를 보고 있는 창이 있으면 그 창으로 가고, 없으면 첫 프로젝트를 열어요. 들어간 프로젝트가 없으면 빈 워크스페이스를 보여 줘요. 이미 보고 있으면 그대로 둬요.
  func callAsFunction(_ workspace: Components.Schemas.WorkspaceDto, from window: WindowDesk) {
    guard workspace.id != window.workspace.id else { return }
    window.placeSheet = nil
    let first = workspace.projects.first.map { WindowPlace(project: $0.id) }
    open(notifier.place(in: workspace.id) ?? first ?? WindowPlace(workspace: workspace.id))
  }

  /// 명령 메뉴에서 고를 수 있는 다른 워크스페이스예요. 조직이 여럿이면 어느 조직의 것인지도 적어요.
  func commands(from window: WindowDesk) -> [PaletteCommand] {
    let organizations = window.session.directory.value?.organizations ?? []
    return organizations.flatMap { organization in
      commands(in: organization, from: window).map { command in
        var command = command
        command.detail = organizations.count > 1 ? organization.title : ""
        return command
      }
    }
  }

  /// 이 조직에서 갈 수 있는 다른 워크스페이스예요.
  func commands(
    in organization: DirectoryOrganization,
    from window: WindowDesk,
  ) -> [PaletteCommand] {
    organization.workspaces.filter { $0.id != window.workspace.id }.map { workspace in
      PaletteCommand(
        id: "workspace \(workspace.id)",
        section: .workspaces,
        title: workspace.title,
        glyph: .symbol("square.stack"),
        waiting: window.session.notices.waiting(in: workspace.id),
      ) { self(workspace, from: window) }
    }
  }
}
