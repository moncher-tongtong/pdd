import PDDApi
import SwiftUI

/// PRD를 쓰고 만들고 합치는 요청이에요. 하나를 열면 그 안을 봐요.
struct RequestsScreen: View {
  let workspace: Workspace

  private var groups: [ListGroup<Request>] {
    Components.Schemas.RequestGroup.allCases.compactMap { group in
      let requests = (workspace.requests.value ?? []).filter { $0.group.value1 == group }
      return requests.isEmpty ? nil : ListGroup(title: group.label, items: requests)
    }
  }

  var body: some View {
    let groups = groups
    let requests = groups.flatMap(\.items)
    if let request = requests.first(where: { $0.id == workspace.trail.current.item }) {
      RequestDetail(request: request, workspace: workspace, desk: workspace.requestDesk)
        .modifier(OpenedItem(
          ids: requests.map(\.id),
          workspace: workspace,
          isEditing: workspace.requestDesk.isEditing(request.id),
        ))
    } else if !requests.isEmpty {
      GroupedList(groups, last: workspace.lastOpened[.requests]) { request in
        workspace.open(request.id, on: .requests)
      } row: { request in
        RequestRow(request: request)
      }
      .navigationTitle(Page.requests.title)
      .toolbar {
        ToolbarItem {
          Button("작업 바로 시작", systemImage: "plus") {
            workspace.composing = Composing(kind: .work)
          }
        }
      }
    } else if workspace.requests.value != nil {
      ContentUnavailableView {
        Text("아직 PRD가 없어요")
      } description: {
        Text("아이디어를 컨펌하거나 작업을 바로 시작하면 여기에 PRD가 생겨요.")
      } actions: {
        Button("작업 바로 시작") { workspace.composing = Composing(kind: .work) }
      }
      .navigationTitle(Page.requests.title)
    } else {
      FeedNotice(problem: workspace.requests.problem).navigationTitle(Page.requests.title)
    }
  }
}
