import SwiftUI

/// 메뉴 막대의 "결정" 메뉴예요. 앞에 있는 창에 보이는 결정에 시켜요.
struct DeskMenu: Commands {
  @FocusedValue(WindowDesk.self) private var window
  /// AI에게 할 말을 적고 있으면 있어요.
  @FocusedValue(ChatDesk.self) private var chat

  private var desk: DecisionDesk? {
    window?.visibleDesk
  }

  /// 돌려보내는 까닭이나 AI에게 할 말을 적고 있는지예요. 그동안의 ⌘↩과 ⌘⌫은 결정이 아니라 적는 글에 하는 일이에요.
  private var isWriting: Bool {
    chat != nil || desk?.isGivingBack == true
  }

  var body: some Commands {
    let approves = !isWriting && desk?.canApprove == true
    let decides = !isWriting && desk?.canDecide == true
    CommandMenu("결정") {
      // 꺼진 메뉴도 단축키를 가져가서, 단축키까지 떼야 까닭이나 할 말을 적는 칸이 받아요.
      Button(desk?.current?.kind.approval ?? "확정하기") { Task { await desk?.approve() } }
        .keyboardShortcut(approves ? KeyboardShortcut(.return) : nil)
        .disabled(!approves)
      Button(desk?.current?.kind.givingBack ?? "수정 요청하기") { desk?.isGivingBack = true }
        .keyboardShortcut(decides ? KeyboardShortcut(.delete) : nil)
        .disabled(!decides)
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
