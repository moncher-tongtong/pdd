import PDDApi
import SwiftUI

/// 요청 하나예요. 위에서 PRD와 구현 과정, 변경 가운데 볼 것을 고르고, 오른쪽에 속성이나 AI와의 대화를 펼쳐요.
struct RequestDetail: View {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk
  let desk: RequestDesk
  @Environment(\.dynamicTypeSize) private var typeSize
  @Narrow private var isNarrow

  private var bar: AnyLayout {
    if typeSize.isAccessibilitySize {
      AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
    } else if isNarrow {
      AnyLayout(HStackLayout(spacing: 6))
    } else {
      AnyLayout(WrapRow(alignment: .center))
    }
  }

  var body: some View {
    Group {
      switch desk.section {
      case .prd: PrdPane(request: request, window: window, project: project)
      case .steps: StepsPane(request: request, window: window, project: project)
      case .changes: ChangesPane(request: request, window: window, project: project)
      }
    }
    .id(request.id)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .safeAreaBar(edge: .top) {
      bar {
        PillRow {
          ForEach(RequestDesk.Section.allCases, id: \.self) { section in
            Button(section.label) { desk.section = section }
              .buttonStyle(.pill(isSelected: section == desk.section))
              .help(section.label, keys: "⌥⌘\(section.number)")
          }
        }
        .fixedSize(horizontal: !isNarrow, vertical: false)
        .layoutPriority(1)
        HStack {
          // 탭 배치에서는 속성이 본문을 덮는 시트라서 여기에만 둬요.
          if window.arrangement == .tabs || !desk.panel.isShowing(.properties) {
            BuildActions(
              request: request,
              place: .bar,
              toaster: window.toaster,
              desk: desk.build(of: request.id),
            )
            .id(request.id)
          }
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
      }
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
    }
    .modifier(SidePanelView(
      requestId: request.id,
      chatTitle: "AI와 이야기하기",
      panel: desk.panel,
      window: window,
      project: project,
    ) {
      RequestProperties(request: request, window: window, project: project)
    })
    .navigationTitle(request.label)
    .task(id: request.id) { await desk.follow(request.id, on: project.live) }
    .modifier(RemovalDialog(
      request: request,
      window: window,
      project: project,
      isInProperties: false,
    ))
  }
}
