import SwiftUI

/// 본문 오른쪽에 요청의 속성이나 AI와의 대화를 펼쳐요. 도구 막대나 메뉴 막대에서 바꿔요.
struct SidePanelView<Properties: View>: ViewModifier {
  let requestId: String
  let chatTitle: String
  @Bindable var panel: SidePanel
  let window: WindowDesk
  let project: ProjectDesk
  @ContentBuilder let properties: Properties

  func body(content: Content) -> some View {
    content
      .modifier(
        SideColumn(
          title: panel.kind == .chat ? chatTitle : "속성",
          isOpen: $panel.isOpen,
          width: panel.kind == .chat
            ? 300 ... 400
            : 280 ... 280,
        ) {
          // 결정을 오르내리면 프로젝트가 바뀔 수 있고, 요청의 id는 프로젝트마다 따로 붙어요.
          let owner = project.live.project
          switch panel.kind {
          case .properties:
            properties.id([owner, requestId]).presentationDetents([.medium, .large])

          case .chat:
            HStack(spacing: 0) {
              if window.arrangement == .sidebar {
                Theme.hairline.frame(width: 1).ignoresSafeArea()
              }
              ChatPane(requestId: requestId, project: project).id(owner)
            }
            .presentationDetents([.large])
          }
        }
      )
      .toolbar {
        ToolbarSpacer(.fixed)
        ToolbarItemGroup {
          Toggle(
            chatTitle,
            systemImage: "bubble.left.and.text.bubble.right",
            isOn: Binding { panel.isShowing(.chat) } set: { _ in window.toggleChat() },
          )
          .help(chatTitle, keys: SidePanel.Kind.chat.keys)
          PropertiesToggle(panel: panel)
        }
      }
  }
}
