import PDDServerApi
import SwiftUI

/// 워크스페이스에 있는 프로젝트를 둘러보고 들어가거나, 보관한 것을 되살려요. 들어간 프로젝트는 바로 열어요.
struct ProjectBrowser: View {
  let workspace: Components.Schemas.WorkspaceDto
  let session: Session
  let open: (String) -> Void
  @State private var desk: WorkspaceDesk
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    desk.errands.isBusy
  }

  private var archived: [Components.Schemas.ArchivedProjectDto] {
    session.directory.value?.workspace(workspace.id)?.archived ?? []
  }

  init(
    workspace: Components.Schemas.WorkspaceDto,
    session: Session,
    open: @escaping (String) -> Void,
  ) {
    self.workspace = workspace
    self.session = session
    self.open = open
    _desk = State(initialValue: WorkspaceDesk(workspace.id, of: session))
  }

  var body: some View {
    SheetForm(width: 480, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트 둘러보기").font(.title2.weight(.semibold))
        Text(workspace.title).foregroundStyle(.secondary)
      }
      Group {
        // 손님은 워크스페이스에 무엇이 있는지 볼 수 없고, 관리하던 프로젝트를 되살리기만 해요.
        if !workspace.guest {
          projects
        }
        if !archived.isEmpty {
          VStack(alignment: .leading, spacing: 8) {
            Text("보관한 프로젝트").font(.headline).accessibilityAddTraits(.isHeader)
            SheetCard(count: archived.count) {
              ForEach(archived, id: \.id) { project in
                ArchivedProjectRow(project: project, desk: desk) {
                  enter(project.id) { await desk.restore(project) }
                }
              }
            }
          }
        }
      }
      .disabled(isBusy)
    } actions: {
      HStack {
        Spacer()
        Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction).disabled(isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .task {
      if !workspace.guest {
        await desk.follow()
      }
    }
  }

  @ContentBuilder
  private var projects: some View {
    if let projects = desk.workspace.value?.projects {
      SheetCard(count: projects.count) {
        ForEach(projects, id: \.id) { project in
          BrowsedProjectRow(project: project, desk: desk) {
            enter(project.id) { await desk.join(project) }
          }
        }
      }
    } else {
      FeedNotice(problem: desk.workspace.problem).frame(minHeight: 160)
    }
  }

  /// 시킨 일이 끝나고 들어가 있으면 시트를 닫고 그 프로젝트를 열어요.
  private func enter(_ project: String, _ work: @escaping () async -> Bool) {
    Task {
      if await work() {
        dismiss()
        open(project)
      }
    }
  }
}
