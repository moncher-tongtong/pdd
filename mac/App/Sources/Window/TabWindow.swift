import SwiftUI

/// 탭에서 화면을 고르고, 연 것은 목록 위로 밀려 들어와요. 탭마다 보던 자리가 남아요.
struct TabWindow: View {
  let session: Session
  @Bindable var workspace: Workspace

  var body: some View {
    TabView(selection: $workspace.tab) {
      ForEach(WindowTab.pages, id: \.self) { page in
        Tab(page.title, systemImage: page.symbol, value: WindowTab.page(page)) {
          SpotStack(tab: page, session: session, workspace: workspace) {
            TabTools(tab: page, session: session, workspace: workspace)
          }
        }
        .badge(page == .decisions ? workspace.desk.queue.mineCount : 0)
      }
      Tab("찾기", systemImage: "magnifyingglass", value: .search, role: .search) {
        SearchPage(workspace: workspace)
      }
    }
    .tabViewSearchActivation(.searchTabSelection)
    .sheet(isPresented: $workspace.showsSettingsSheet) {
      SettingsSheet(session: session, workspace: workspace)
    }
  }
}
