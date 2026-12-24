import PDDApi
import SwiftUI

/// 아이디어 하나예요. 정리한 것과 처음 적은 글, 의견을 읽고 아래에서 의견을 더해요.
struct IdeaDetail: View {
  let idea: Idea
  let window: WindowDesk
  let project: ProjectDesk
  @State private var scroll: ScrollPosition = .init()

  private var isEditing: Binding<Bool> {
    Binding { project.ideaDesk.edits[idea.id] != nil } set: { isEditing in
      if !isEditing {
        project.ideaDesk.edits[idea.id] = nil
      }
    }
  }

  private var isRemoving: Binding<Bool> {
    Binding { project.ideaDesk.removing == idea.id } set: { isRemoving in
      if !isRemoving {
        project.ideaDesk.removing = nil
      }
    }
  }

  var body: some View {
    let desk = project.ideaDesk
    @Bindable var panel = desk.panel
    ScrollView {
      VStack(alignment: .leading, spacing: 28) {
        VStack(alignment: .leading, spacing: 10) {
          DetailTitle(text: idea.label)
          RefusalLabel(reason: desk.refusal(of: .remove, on: idea.id))
        }
        IdeaSummary(idea: idea, desk: desk)
        if window.arrangement == .tabs {
          IdeaConfirmation(idea: idea, window: window, project: project)
        }
        DetailSection(title: "처음 적은 것") {
          Text(idea.body).font(.title3).lineSpacing(5)
        }
        Divider().overlay(Theme.hairline)
        IdeaThread(idea: idea, desk: desk)
      }
      .textSelection(.enabled)
      .readingColumn()
    }
    .scrollPosition($scroll)
    .safeAreaBar(edge: .bottom) {
      if let opine = idea.action(.opine) {
        OpinionBar(idea: idea, blocked: opine.blocked, desk: desk) {
          withAnimation(.snappy(duration: 0.2)) { scroll.scrollTo(edge: .bottom) }
        }
      }
    }
    .modifier(SideColumn(title: "속성", isOpen: $panel.isOpen, width: 280 ... 280) {
      IdeaProperties(idea: idea, window: window, project: project)
        .presentationDetents([.medium, .large])
    })
    .toolbar { IdeaTools(idea: idea, desk: desk) }
    .onKey { key in
      guard key == "e", idea.allows(.edit) else { return false }
      desk.edits[idea.id] = Draft(idea)
      return true
    }
    .sheet(isPresented: isEditing) { IdeaEditor(idea: idea, desk: desk) }
    .confirmationDialog(
      "이 아이디어를 지울까요?",
      isPresented: isRemoving,
      titleVisibility: .visible,
    ) {
      Button("지우기", role: .destructive) {
        Task { await desk.remove(idea, from: window) }
      }
    } message: {
      Text("의견과 정리한 내용까지 모두 사라지고 되살릴 수 없어요.")
    }
  }
}
