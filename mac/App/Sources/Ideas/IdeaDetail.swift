import PDDApi
import SwiftUI

/// 아이디어 하나예요. 정리한 것과 처음 적은 글, 의견을 읽고 아래에서 의견을 더해요.
struct IdeaDetail: View {
  let idea: Idea
  let workspace: Workspace
  @State private var scroll: ScrollPosition = .init()

  var body: some View {
    @Bindable var desk = workspace.ideaDesk
    ScrollView {
      VStack(alignment: .leading, spacing: 28) {
        VStack(alignment: .leading, spacing: 10) {
          Text(idea.label).font(.system(size: 24, weight: .semibold))
          RefusalLabel(reason: desk.refusal(of: .remove, on: idea.id))
        }
        IdeaSummary(idea: idea, desk: desk)
        DetailSection(title: "처음 적은 것") {
          Text(idea.body).font(.title3).lineSpacing(5)
        }
        Divider().overlay(Theme.hairline)
        IdeaThread(idea: idea, desk: desk)
      }
      .textSelection(.enabled)
      .frame(maxWidth: 680, alignment: .leading)
      .padding(.horizontal, 36)
      .padding(.vertical, 24)
      .frame(maxWidth: .infinity)
    }
    .scrollPosition($scroll)
    .safeAreaBar(edge: .bottom) {
      if let opine = idea.action(.opine) {
        OpinionBar(idea: idea, blocked: opine.blocked, desk: desk) {
          withAnimation(.snappy(duration: 0.2)) { scroll.scrollTo(edge: .bottom) }
        }
      }
    }
    .inspector(isPresented: $desk.showsProperties) {
      IdeaProperties(idea: idea, workspace: workspace)
        .inspectorColumnWidth(min: 220, ideal: 260, max: 360)
    }
    .toolbar { IdeaTools(idea: idea, desk: desk) }
    .onKey { key in
      guard key == "e", idea.allows(.edit) else { return false }
      desk.editing = idea
      return true
    }
    .sheet(item: $desk.editing) { IdeaEditor(idea: $0, desk: desk) }
    .confirmationDialog("이 아이디어를 지울까요?", isPresented: $desk.asksRemoval) {
      Button("지우기", role: .destructive) {
        Task {
          if await desk.remove(idea) {
            workspace.go(to: .ideas)
          }
        }
      }
    } message: {
      Text("의견과 정리한 내용까지 모두 사라지고 되살릴 수 없어요.")
    }
  }
}
