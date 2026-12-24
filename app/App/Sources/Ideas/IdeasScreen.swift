import PDDApi
import SwiftUI

/// 의견을 모으고 있거나 PRD로 넘어간 아이디어예요. 하나를 열면 그 안을 봐요.
struct IdeasScreen: View {
  let window: WindowDesk
  let project: ProjectDesk
  let opened: Idea.ID?

  private var groups: [ListGroup<Idea>] {
    Components.Schemas.IdeaStage.allCases.compactMap { stage in
      let ideas = (project.ideas.value ?? []).filter { $0.stage.value1 == stage }
      return ideas.isEmpty ? nil : ListGroup(title: stage.label, items: ideas)
    }
  }

  var body: some View {
    let groups = groups
    let ideas = groups.flatMap(\.items)
    if let idea = ideas.first(where: { $0.id == opened }) {
      IdeaDetail(idea: idea, window: window, project: project)
        .id(idea.id)
        .navigationTitle(idea.label)
        .modifier(OpenedItem(ids: ideas.map(\.id), window: window))
    } else if opened != nil, window.arrangement == .tabs, project.ideas.value != nil {
      ContentUnavailableView {
        Text("아이디어를 찾을 수 없어요")
      } description: {
        Text("지워졌거나 아직 받아 오지 못했어요.")
      }
      .navigationTitle(Page.ideas.title)
    } else if !ideas.isEmpty {
      GroupedList(groups, last: project.lastOpened[.ideas]) { idea in
        window.open(idea.id, on: .ideas)
      } row: { idea in
        IdeaRow(idea: idea)
      } actions: { idea in
        IdeaRowActions(idea: idea, window: window, project: project)
      }
      .navigationTitle(Page.ideas.title)
      .toolbar {
        ToolbarItem {
          Button("아이디어 올리기", systemImage: "plus") {
            window.composing = Composing(kind: .idea)
          }
        }
      }
    } else if project.ideas.value != nil {
      ContentUnavailableView {
        Text("아직 올라온 아이디어가 없어요")
      } description: {
        Text("떠오르는 만큼만 적으면 AI가 짧게 정리하고, 여기서 의견을 모아요.")
      } actions: {
        Button("아이디어 올리기") { window.composing = Composing(kind: .idea) }
      }
      .navigationTitle(Page.ideas.title)
    } else {
      FeedNotice(problem: project.ideas.problem).navigationTitle(Page.ideas.title)
    }
  }
}
