import PDDApi
import SwiftUI

/// 의견을 모으고 있거나 PRD로 넘어간 아이디어예요. 하나를 열면 그 안을 봐요.
struct IdeasScreen: View {
  let workspace: Workspace

  private var groups: [ListGroup<Idea>] {
    Components.Schemas.IdeaStage.allCases.compactMap { stage in
      let ideas = (workspace.ideas.value ?? []).filter { $0.stage.value1 == stage }
      return ideas.isEmpty ? nil : ListGroup(title: stage.label, items: ideas)
    }
  }

  var body: some View {
    let groups = groups
    let ideas = groups.flatMap(\.items)
    if let idea = ideas.first(where: { $0.id == workspace.trail.current.item }) {
      IdeaDetail(idea: idea, workspace: workspace)
        .id(idea.id)
        .navigationTitle(idea.label)
        .modifier(OpenedItem(ids: ideas.map(\.id), workspace: workspace))
    } else if !ideas.isEmpty {
      GroupedList(groups, last: workspace.lastOpened[.ideas]) { idea in
        workspace.open(idea.id, on: .ideas)
      } row: { idea in
        IdeaRow(idea: idea)
      }
      .navigationTitle(Page.ideas.title)
      .toolbar {
        ToolbarItem {
          Button("아이디어 올리기", systemImage: "plus") {
            workspace.composing = Composing(kind: .idea)
          }
        }
      }
    } else if workspace.ideas.value != nil {
      ContentUnavailableView {
        Text("아직 올라온 아이디어가 없어요")
      } description: {
        Text("떠오르는 만큼만 적으면 AI가 짧게 정리하고, 여기서 의견을 모아요.")
      } actions: {
        Button("아이디어 올리기") { workspace.composing = Composing(kind: .idea) }
      }
      .navigationTitle(Page.ideas.title)
    } else {
      FeedNotice(problem: workspace.ideas.problem).navigationTitle(Page.ideas.title)
    }
  }
}
