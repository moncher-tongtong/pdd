import PDDApi
import SwiftUI

/// 목록에서 아이디어에 바로 하는 일이에요. 적거나 다시 물어야 하는 일은 아이디어를 열어서 해요.
struct IdeaRowActions: View {
  let idea: Idea
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let desk = project.ideaDesk
    if idea.allows(.join) {
      Button("참여하기", systemImage: "person.badge.plus") {
        Task {
          await desk.join(idea.id)
          show(refusalOf: .join)
        }
      }
    } else if idea.allows(.leave) {
      Button("참여 그만하기", systemImage: "person.badge.minus") {
        Task {
          await desk.leave(idea.id)
          show(refusalOf: .leave)
        }
      }
    }
    if idea.allows(.edit) {
      Button("수정하기…", systemImage: "pencil") {
        window.open(idea.id, on: .ideas)
        desk.edits[idea.id] = desk.edits[idea.id] ?? Draft(idea)
      }
    }
    if idea.allows(.remove) {
      Button("지우기…", systemImage: "trash", role: .destructive) {
        window.open(idea.id, on: .ideas)
        desk.removing = idea.id
      }
    }
  }

  /// 줄에는 서버가 받지 않은 까닭을 적을 자리가 없어서, 까닭이 있는 속성을 펼쳐요.
  private func show(refusalOf action: IdeaDesk.Action) {
    if project.ideaDesk.refusal(of: action, on: idea.id) != nil {
      window.open(idea.id, on: .ideas)
      project.ideaDesk.panel.show(.properties)
    }
  }
}
