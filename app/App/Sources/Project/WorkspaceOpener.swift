import PDDServerApi
import SwiftUI

/// 갈 수 있는 워크스페이스와, 거기로 가는 길이에요. 붙어 본 다른 서버의 것은 이미 받아 둔 것만 알아요.
@MainActor
struct WorkspaceOpener: DynamicProperty {
  @Environment(Servers.self) private var servers
  @Environment(Notifier.self) private var notifier
  @Environment(\.openedPlace) private var opened
  #if os(macOS)
  @Environment(LocalServer.self) private var local
  #endif
  private let open: ProjectOpener = .init()

  /// 이 창의 서버가 맨 앞이에요.
  var known: [KnownWorkspaces] {
    let all = servers.recent.compactMap { workspaces(on: $0.server) }
      .filter { !$0.workspaces.isEmpty }
    let here = opened.wrappedValue?.server
    return all.filter { $0.id == here } + all.filter { $0.id != here }
  }

  /// 그 워크스페이스를 보고 있는 창이 있으면 그 창으로 가고, 없으면 첫 프로젝트를 열어요. 들어간 프로젝트가 없으면 빈 워크스페이스를 보여 줘요. 이미 보고 있으면 그대로 둬요.
  func callAsFunction(
    _ workspace: Components.Schemas.WorkspaceDto,
    on server: KnownWorkspaces,
    from window: WindowDesk,
  ) {
    guard workspace.id != window.workspace.id else { return }
    window.placeSheet = nil
    let first = workspace.projects.first.map { WindowPlace(server: server.id, project: $0.id) }
    open(
      notifier.place(in: workspace.id) ?? first
        ?? WindowPlace(server: server.id, workspace: workspace.id)
    )
  }

  private func workspaces(on server: ServerID) -> KnownWorkspaces? {
    switch server {
    #if os(macOS)
    case .thisMac:
      return local.server.map {
        KnownWorkspaces(id: server, name: "이 Mac", session: servers.session(at: $0.url))
      }
    #endif

    case .remote(let url):
      let session = servers.session(at: url)
      return KnownWorkspaces(id: server, name: session.visit?.server ?? "", session: session)
    }
  }
}

extension WorkspaceOpener {
  /// 명령 메뉴에서 고를 수 있는 다른 워크스페이스예요.
  func commands(from window: WindowDesk) -> [PaletteCommand] {
    known.flatMap { commands(on: $0, from: window) }
  }

  /// 서버 하나에 있는 다른 워크스페이스예요.
  func commands(on server: KnownWorkspaces, from window: WindowDesk) -> [PaletteCommand] {
    let isOnly = known.count == 1
    return server.workspaces.filter { $0.id != window.workspace.id }.map { workspace in
      PaletteCommand(
        id: "workspace \(workspace.id)",
        section: .workspaces,
        title: workspace.title,
        detail: isOnly ? "" : server.name,
        glyph: .symbol("square.stack"),
        waiting: server.session.notices.waiting(in: workspace.id),
      ) { self(workspace, on: server, from: window) }
    }
  }
}
