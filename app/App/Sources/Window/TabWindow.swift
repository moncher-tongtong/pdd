import PDDServerApi
import SwiftUI

/// 탭에서 화면을 고르고, 연 것은 목록 위로 밀려 들어와요. 탭마다 보던 자리가 남아요.
struct TabWindow: View {
  let session: Session
  @Bindable var window: WindowDesk

  var body: some View {
    TabView(selection: $window.tab) {
      ForEach(WindowTab.pages, id: \.self) { page in
        Tab(page.title, systemImage: page.symbol, value: WindowTab.page(page)) {
          SpotStack(tab: page, session: session, window: window) {
            TabTools(tab: page, session: session, window: window)
          }
        }
        .badge(page == .decisions ? session.notices.waiting(in: window.workspace.id) : 0)
      }
      Tab("검색", systemImage: "magnifyingglass", value: .search, role: .search) {
        SearchPage(window: window)
      }
    }
    .tabViewSearchActivation(.searchTabSelection)
    .sheet(isPresented: $window.showsSettingsSheet) {
      SettingsSheet(session: session, window: window)
    }
  }
}
