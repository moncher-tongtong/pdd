import SwiftUI

/// 메뉴 막대의 "보기" 메뉴에 더해요. 연 PRD에서 볼 것을 고르고, 오른쪽의 속성과 대화를 여닫아요.
struct ViewMenu: Commands {
  @FocusedValue(WindowDesk.self) private var window

  var body: some Commands {
    CommandGroup(before: .sidebar) {
      let desk = window?.openedRequestDesk
      ForEach(RequestDesk.Section.allCases, id: \.self) { section in
        Toggle(section.label, isOn: Binding { desk?.section == section } set: { _ in
          desk?.section = section
        })
        .keyboardShortcut(KeyEquivalent(section.number), modifiers: [.option, .command])
        .disabled(desk == nil)
      }
      Divider()
      let panel = window?.sidePanel
      Toggle("속성", isOn: Binding { panel?.isShowing(.properties) == true } set: { _ in
        panel?.toggle(.properties)
      })
      .keyboardShortcut(KeyEquivalent(SidePanel.Kind.properties.letter))
      .disabled(panel == nil)
      Toggle("AI와 이야기하기", isOn: Binding { panel?.isShowing(.chat) == true } set: { _ in
        window?.toggleChat()
      })
      .keyboardShortcut(KeyEquivalent(SidePanel.Kind.chat.letter))
      .disabled(window?.openedRequestId == nil)
      Divider()
    }
  }
}
