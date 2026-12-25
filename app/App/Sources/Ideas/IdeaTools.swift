import PDDApi
import SwiftUI

/// 연 아이디어를 고치거나 지우고, 속성을 여닫아요.
struct IdeaTools: ToolbarContent {
  let idea: Idea
  let desk: IdeaDesk

  var body: some ToolbarContent {
    ToolbarSpacer(.fixed)
    ToolbarItemGroup {
      if let edit = idea.action(.edit), let remove = idea.action(.remove) {
        Menu("더 보기", systemImage: "ellipsis") {
          Button { desk.edits[idea.id] = Draft(idea) } label: {
            Text("수정하기…")
            if let blocked = edit.blocked {
              Text(blocked)
            }
          }
          .disabled(edit.blocked != nil)
          Button(role: .destructive) { desk.removing = idea.id } label: {
            Text("지우기…")
            if let blocked = remove.blocked {
              Text(blocked)
            }
          }
          .disabled(remove.blocked != nil)
        }
        .menuIndicator(.hidden)
      }
      PropertiesToggle(panel: desk.panel)
    }
  }
}
