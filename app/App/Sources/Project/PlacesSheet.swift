import PDDServerApi
import SwiftUI

/// 사이드바가 없는 배치에서 프로젝트와 워크스페이스를 오가고 설정을 열어요.
struct PlacesSheet: View {
  let session: Session
  let window: WindowDesk
  private let openWorkspace: WorkspaceOpener = .init()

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
    // 닫은 시트도 잠깐 남아 있어요. 그때도 알리면 창의 알림과 겹쳐서, 확인을 누를 때 앱이 죽어요.
    .modifier(ArchiveRefusal(window: window, isCovered: window.placeSheet != .places))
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

  private var workspaces: some View {
    ForEach(session.directory.value?.organizations ?? [], id: \.id) { organization in
      let commands = openWorkspace.commands(in: organization, from: window)
      if !commands.isEmpty || organization.manages || organization.problem != nil {
        VStack(alignment: .leading, spacing: 2) {
          SidebarHeading(title: "조직 · \(organization.title)")
          RefusalLabel(reason: organization.problem).padding(.horizontal, 8)
          ForEach(commands) { command in
            Button(action: command.run) { CommandRow(command: command) }
              .buttonStyle(.quietRow(isSelected: false))
          }
          if organization.manages {
            EntryRow(title: "워크스페이스 만들기…", symbol: "rectangle.stack.badge.plus") {
              window.placeSheet = .newWorkspace(organization)
            }
          }
        }
      }
    }
  }

  private var others: some View {
    VStack(alignment: .leading, spacing: 2) {
      EntryRow(title: "조직 만들기…", symbol: "building.2") { window.placeSheet = .newOrganization }
      EntryRow(title: "초대 코드 입력…", symbol: "ticket") { window.placeSheet = .inviteCode }
      EntryRow(title: "설정", symbol: Page.settings.symbol) { window.go(to: .settings) }
    }
  }
}
