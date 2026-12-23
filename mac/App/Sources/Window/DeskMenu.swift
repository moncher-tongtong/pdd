import SwiftUI

/// 메뉴 막대의 "결정" 메뉴예요. 앞에 있는 창에 보이는 결정에 시켜요.
struct DeskMenu: Commands {
  @FocusedValue(Workspace.self) private var workspace

  private var desk: DecisionDesk? {
    workspace?.visibleDesk
  }

  var body: some Commands {
    CommandMenu("결정") {
      Button("이대로 확정하기") { Task { await desk?.approve() } }
        .keyboardShortcut(.return)
        .disabled(desk?.canApprove != true)
      Button("돌려보내기") { desk?.isGivingBack = true }
        .keyboardShortcut(.delete)
        .disabled(desk?.canDecide != true)
      Divider()
      Button("다음 결정") { desk?.move(by: 1) }
        .keyboardShortcut("]")
        .disabled(desk == nil)
      Button("이전 결정") { desk?.move(by: -1) }
        .keyboardShortcut("[")
        .disabled(desk == nil)
      Divider()
      Button("속성 보이기 또는 가리기") { desk?.showsProperties.toggle() }
        .keyboardShortcut("i", modifiers: [.option, .command])
        .disabled(desk == nil)
    }
  }
}
