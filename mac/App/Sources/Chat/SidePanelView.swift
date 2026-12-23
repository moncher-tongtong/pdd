import SwiftUI

/// 본문 오른쪽에 요청의 속성이나 AI와의 대화를 펼쳐요. 도구 막대의 버튼이나 `I`와 `A`로 바꿔요.
struct SidePanelView<Properties: View>: ViewModifier {
  let requestId: String
  let chatTitle: String
  let panel: SidePanel
  let workspace: Workspace
  @ContentBuilder let properties: Properties

  func body(content: Content) -> some View {
    content
      .modifier(
        SideColumn(
          isOpen: panel.isOpen,
          width: panel.kind == .chat
            ? 300 ... 400
            : 280 ... 280,
        ) {
          switch panel.kind {
          case .properties: properties.id(requestId)

          case .chat:
            HStack(spacing: 0) {
              Theme.hairline.frame(width: 1).ignoresSafeArea()
              ChatPane(requestId: requestId, workspace: workspace)
            }
          }
        }
      )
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
