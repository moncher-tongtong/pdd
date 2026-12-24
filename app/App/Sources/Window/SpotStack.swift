import SwiftUI

/// 화면 하나와 그 위로 밀려 들어온 것이에요. 둘 다 `Workspace`의 자리에서 나와요.
struct SpotStack<Tools: ToolbarContent>: View {
  let tab: Page
  let session: Session
  let workspace: Workspace
  /// 맨 아래 화면의 도구 막대에 더 놓는 것이에요.
  @ContentBuilder let tools: Tools

  var body: some View {
    NavigationStack(
      path: Binding { workspace.path(in: tab) } set: { workspace.pop(to: $0, in: tab) }
    ) {
      page(at: workspace.root(of: tab))
        .toolbar { tools }
        .navigationDestination(for: Spot.self) { spot in
          page(at: spot).toolbarTitleDisplayMode(.inline)
        }
    }
  }

  private func page(at spot: Spot) -> some View {
    PageView(spot: spot, session: session, workspace: workspace)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .safeAreaBar(edge: .top, spacing: 0) {
        ConnectionNotice(status: workspace.live.status)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.horizontal, 12)
      }
      .background(Theme.surface)
  }
}
