import PDDServerApi
import SwiftUI

/// 사이드바가 없는 배치에서 프로젝트와 워크스페이스를 오가고 설정을 열어요.
struct PlacesSheet: View {
  let session: Session
  let window: WindowDesk
  private let openWorkspace: WorkspaceOpener = .init()
  private let open: ProjectOpener = .init()

  var body: some View {
    SheetForm(width: 380, padding: 24) {
      Text(window.title).font(.title2.weight(.semibold))
      Group {
        projects
        workspaces
        others
      }
      .padding(.horizontal, -8)
    } actions: {
      HStack {
        Spacer()
        Button("닫기") { window.placeSheet = nil }.keyboardShortcut(.cancelAction)
      }
    }
    .modifier(ArchiveRefusal(window: window, isCovered: false))
  }

  private var projects: some View {
    VStack(alignment: .leading, spacing: 2) {
      ForEach(window.workspace.projects, id: \.id) { project in
        let isCurrent = project.id == window.current
        Button { window.choose(project: project.id) } label: {
          HStack(spacing: 10) {
            ProjectMark(name: project.name)
            Text(project.name).oneLine()
            Spacer(minLength: 0)
            ArchivingMark(lifecycle: window.project(project.id).lifecycle)
            if let problem = project.problem {
              ProblemMark(problem: problem)
            }
            if isCurrent {
              Image(systemName: "checkmark").foregroundStyle(Theme.accent)
                .accessibilityHidden(true)
            }
          }
          .padding(.vertical, 3)
        }
        .buttonStyle(.quietRow(isSelected: false))
        .accessibilityAddTraits(isCurrent ? .isSelected : [])
        .modifier(ProjectMenu(project: project, window: window))
      }
      if window.workspace.browsable {
        EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") {
          window.placeSheet = .browser
        }
      }
    }
  }

  @ContentBuilder
  private var workspaces: some View {
    let known = openWorkspace.known
    ForEach(known) { server in
      if let organization = server.organization {
        elsewhere(titled: organization, on: [server])
      }
    }
    elsewhere(titled: "다른 워크스페이스", on: known.filter { $0.organization == nil })
  }

  @ContentBuilder
  private func elsewhere(titled title: String, on servers: [KnownWorkspaces]) -> some View {
    let commands = servers.flatMap { openWorkspace.commands(on: $0, from: window) }
    if !commands.isEmpty {
      VStack(alignment: .leading, spacing: 2) {
        SidebarHeading(title: title)
        ForEach(commands) { command in
          Button(action: command.run) { CommandRow(command: command) }
            .buttonStyle(.quietRow(isSelected: false))
        }
      }
    }
  }

  private var others: some View {
    VStack(alignment: .leading, spacing: 2) {
      if let newWorkspace = session.directory.value?.newWorkspace?.value1 {
        EntryRow(title: "워크스페이스 만들기…", symbol: "rectangle.stack.badge.plus") {
          window.placeSheet = .newWorkspace(newWorkspace)
        }
      }
      if session.visit?.name != nil {
        EntryRow(title: "초대 코드 넣기…", symbol: "ticket") { window.placeSheet = .inviteCode }
      }
      EntryRow(title: "다른 서버 고르기", symbol: "network") {
        window.placeSheet = nil
        open(nil)
      }
      EntryRow(title: "설정", symbol: Page.settings.symbol) { window.go(to: .settings) }
    }
  }
}
