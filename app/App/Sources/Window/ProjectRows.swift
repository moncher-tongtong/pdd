import PDDServerApi
import SwiftUI

/// 이 워크스페이스에서 들어간 프로젝트예요. 지금의 프로젝트만 펼쳐서 그 안의 화면을 보여 줘요.
struct ProjectRows: View {
  let window: WindowDesk

  var body: some View {
    SidebarHeading(title: "프로젝트")
    ForEach(window.workspace.projects, id: \.id) { project in
      let isCurrent = project.id == window.current
      let desk = window.project(project.id)
      Button { window.choose(project: project.id) } label: {
        HStack(spacing: 8) {
          Image(systemName: "chevron.right")
            .font(.caption2.weight(.semibold))
            .foregroundStyle(.secondary)
            .rotationEffect(.degrees(isCurrent ? 90 : 0))
            .glyphColumn()
            .accessibilityHidden(true)
          Text(project.name).lineLimit(1)
          Spacer(minLength: 0)
          ArchivingMark(lifecycle: desk.lifecycle)
          if let problem = project.problem {
            ProblemMark(problem: problem)
          }
        }
      }
      .buttonStyle(.quietRow(isSelected: false))
      .accessibilityValue(isCurrent ? "펼침" : "접힘")
      .modifier(ProjectMenu(project: project, window: window))
      if isCurrent {
        Group {
          PageRow(page: .ideas, window: window)
          PageRow(page: .requests, window: window)
          PageRow(page: .release, window: window)
          ProductPages(window: window, project: desk)
        }
        .padding(.leading, 16)
      }
    }
    if window.workspace.browsable {
      Button { window.placeSheet = .browser } label: {
        HStack(spacing: 8) {
          Image(systemName: "square.grid.2x2").glyphColumn().accessibilityHidden(true)
          Text("프로젝트 둘러보기").lineLimit(1)
        }
        .foregroundStyle(.secondary)
      }
      .buttonStyle(.quietRow(isSelected: false))
    }
  }
}
