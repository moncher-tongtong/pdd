import PDDServerApi
import SwiftUI

/// 화면 하나와 그 위로 밀려 들어온 것이에요. 둘 다 `WindowDesk`의 자리에서 나와요.
struct SpotStack<Tools: ToolbarContent>: View {
  let tab: Page
  let session: Session
  let window: WindowDesk
  /// 맨 아래 화면의 도구 막대에 더 놓는 것이에요.
  @ContentBuilder let tools: Tools

  private var projectName: String? {
    window.shownName(of: window.current)
  }

  /// 제목 자리에 화면을 바꿔 보는 칸이 있는지예요.
  private var picksView: Bool {
    !WindowTab.views(in: tab).isEmpty
  }

  var body: some View {
    NavigationStack(
      path: Binding { window.path(in: tab) } set: { window.pop(to: $0, in: tab) }
    ) {
      page(at: window.root(of: tab))
        .toolbar { tools }
        .navigationDestination(for: Spot.self) { spot in
          page(at: spot).toolbarTitleDisplayMode(.inline)
        }
    }
  }

  private func page(at spot: Spot) -> some View {
    PageView(spot: spot, session: session, window: window)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .safeAreaBar(edge: .top, spacing: 0) {
        SpotBar(
          projectName: picksView && !spot.isPushed ? projectName : nil,
          status: session.live.status,
        )
      }
      .modifier(Subtitle(
        text: spot.page.isInProject && (!picksView || spot.isPushed)
          ? projectName
          : nil
      ))
      .background(Theme.surface)
  }
}

private struct Subtitle: ViewModifier {
  let text: String?

  func body(content: Content) -> some View {
    if let text {
      content.navigationSubtitle(text)
    } else {
      content
    }
  }
}
