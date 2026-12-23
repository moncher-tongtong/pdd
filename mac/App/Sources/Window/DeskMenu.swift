import SwiftUI

/// 메뉴 막대의 "결정" 메뉴예요. 앞에 있는 창에 보이는 결정에 시켜요.
struct DeskMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace
  /// AI에게 할 말을 적고 있으면 있어요. 그 동안의 ⌘↩과 ⌘⌫은 결정이 아니라 적는 글에 하는 일이에요.
  @FocusedValue(ChatDesk.self) private var chat

  private var desk: DecisionDesk? {
    workspace?.visibleDesk
  }

  var body: some Commands {
    CommandMenu("결정") {
      Button("이대로 확정하기") { Task { await desk?.approve() } }
        .keyboardShortcut(.return)
        .disabled(chat != nil || desk?.canApprove != true)
      Button("돌려보내기") { desk?.isGivingBack = true }
        .keyboardShortcut(.delete)
        .disabled(chat != nil || desk?.canDecide != true)
      Divider()
      Button("다음 결정") { desk?.move(by: 1) }
        .keyboardShortcut(.downArrow, modifiers: [.option, .command])
        .disabled(desk == nil)
      Button("이전 결정") { desk?.move(by: -1) }
        .keyboardShortcut(.upArrow, modifiers: [.option, .command])
        .disabled(desk == nil)
    }
  }
}
