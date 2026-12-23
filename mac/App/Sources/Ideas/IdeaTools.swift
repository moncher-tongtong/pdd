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
          Button { desk.editing = idea } label: {
            Text("고치기…")
            if let blocked = edit.blocked {
              Text(blocked)
            }
          }
          .disabled(edit.blocked != nil)
          Button(role: .destructive) { desk.asksRemoval = true } label: {
            Text("지우기…")
            if let blocked = remove.blocked {
              Text(blocked)
            }
          }
          .disabled(remove.blocked != nil)
        }
        .menuIndicator(.hidden)
      }
      Button("속성", systemImage: "sidebar.trailing") { desk.showsProperties.toggle() }
        .keyboardShortcut("i")
        .help("속성 ⌘I")
    }
  }
}
