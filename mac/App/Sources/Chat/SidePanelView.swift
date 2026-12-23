import SwiftUI

/// 본문 오른쪽에 요청의 속성이나 AI와의 대화를 펼쳐요. 도구 막대의 버튼이나 `I`와 `A`로 바꿔요.
struct SidePanelView<Properties: View>: ViewModifier {
  let requestId: String
  let chatTitle: String
  @Bindable var panel: SidePanel
  let workspace: Workspace
  @ContentBuilder let properties: Properties

  func body(content: Content) -> some View {
    // 본문이 통째로 바뀌면 끌어 둔 패널의 폭이 되돌아가서, 바뀌지 않는 것으로 감싸요.
    ZStack { content }
      // 본문의 최소 폭에는 사이드바의 폭이 두 번 더해져요. 최소 폭을 없애지 않으면 좁은 창에서 양옆이 잘려요.
      .frame(minWidth: 0, maxWidth: .infinity)
      .inspector(isPresented: $panel.isOpen) {
        ZStack {
          switch panel.kind {
          case .properties: properties.id(requestId)
          case .chat: ChatPane(requestId: requestId, workspace: workspace)
          }
        }
        .inspectorColumnWidth(min: 240, ideal: 300, max: 640)
      }
      .toolbar {
        ToolbarSpacer(.fixed)
        ToolbarItemGroup {
          Toggle(
            chatTitle,
            systemImage: "bubble.left.and.text.bubble.right",
            isOn: Binding { panel.isShowing(.chat) } set: { _ in toggleChat() },
          )
          .help("\(chatTitle) (A)")
          Toggle(
            "속성",
            systemImage: "sidebar.trailing",
            isOn: Binding { panel.isShowing(.properties) } set: { _ in panel.toggle(.properties) },
          )
          .help("속성 (I)")
        }
      }
      .onKey { key in
        switch key {
        case "a": toggleChat()
        case "i": panel.toggle(.properties)
        default: return false
        }
        return true
      }
  }

  private func toggleChat() {
    workspace.toggleChat(of: requestId, in: panel)
  }
}
