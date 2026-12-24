import PDDApi
import SwiftUI

/// PRD를 쓰고 만들고 합치는 요청이에요. 하나를 열면 그 안을 봐요.
struct RequestsScreen: View {
  let window: WindowDesk
  let project: ProjectDesk
  let opened: Request.ID?

  private var groups: [ListGroup<Request>] {
    Components.Schemas.RequestGroup.allCases.compactMap { group in
      let requests = (project.requests.value ?? []).filter { $0.group.value1 == group }
      return requests.isEmpty ? nil : ListGroup(title: group.label, items: requests)
    }
  }

  var body: some View {
    let groups = groups
    let requests = groups.flatMap(\.items)
    if let request = requests.first(where: { $0.id == opened }) {
      RequestDetail(request: request, window: window, project: project, desk: project.requestDesk)
        .modifier(OpenedItem(
          ids: requests.map(\.id),
          window: window,
          isEditing: project.requestDesk.isEditing(request.id),
        ))
    } else if opened != nil, window.arrangement == .tabs, project.requests.value != nil {
      ContentUnavailableView {
        Text("PRD를 찾을 수 없어요")
      } description: {
        Text("지워졌거나 아직 받아 오지 못했어요.")
      }
      .navigationTitle(Page.requests.title)
    } else if !requests.isEmpty {
      GroupedList(groups, last: project.lastOpened[.requests]) { request in
        window.open(request.id, on: .requests)
      } row: { request in
        RequestRow(request: request)
      } actions: { request in
        Button("AI와 이야기하기", systemImage: "bubble.left.and.text.bubble.right") {
          window.openChat(of: request.id)
        }
      }
      .navigationTitle(Page.requests.title)
      .toolbar {
        ToolbarItem {
          Button("작업 바로 시작", systemImage: "plus") {
            window.composing = Composing(kind: .work)
          }
        }
      }
    } else if project.requests.value != nil {
      ContentUnavailableView {
        Text("아직 PRD가 없어요")
      } description: {
        Text("아이디어를 컨펌하거나 작업을 바로 시작하면 여기에 PRD가 생겨요.")
      } actions: {
        Button("작업 바로 시작") { window.composing = Composing(kind: .work) }
      }
      .navigationTitle(Page.requests.title)
    } else {
      FeedNotice(problem: project.requests.problem).navigationTitle(Page.requests.title)
    }
  }
}
