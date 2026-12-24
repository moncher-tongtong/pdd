import PDDApi
import SwiftUI

/// 아이디어를 컨펌해서 PRD로 넘겨요. 컨펌한 뒤에는 PRD로 가요.
struct IdeaConfirmation: View {
  let idea: Idea
  let workspace: Workspace

  private var desk: IdeaDesk {
    workspace.ideaDesk
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      if let confirm = idea.action(.confirm) {
        Button { Task { await desk.confirm(idea) } } label: {
          BusyLabel(title: "컨펌하기", isBusy: desk.errand.running?.action == .confirm)
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .keyboardShortcut(.return, modifiers: [.shift, .command])
        .disabled(confirm.blocked != nil || desk.errand.running != nil)
        .help("컨펌하기", keys: "⇧⌘↩")
        Text(confirm.blocked ?? "컨펌하면 AI와 PRD를 쓰기 시작해요.").foregroundStyle(.secondary)
        RefusalLabel(reason: desk.refusal(of: .confirm, on: idea.id))
      } else if let name = idea.confirmedBy {
        Button { workspace.openChat(of: idea.id) } label: {
          Text("PRD 보기").frame(maxWidth: .infinity)
        }
        Text("\(name) 님이 컨펌했어요. 이제 PRD에서 이어 가요.").foregroundStyle(.secondary)
      }
    }
    .controlSize(.large)
    .font(.callout)
  }
}
