import SwiftUI

/// 같은 네트워크의 Mac이 열어 둔 프로젝트를 찾아요. 누르면 바로 붙어요.
struct NearbyList: View {
  let open: (Project) -> Void
  @State private var browser: NearbyBrowser = .init()
  /// 어디에 떠 있는지 묻고 있는 것이에요.
  @State private var opening: NearbyProject.ID?
  @State private var missing: NearbyProject?

  var body: some View {
    NearbyRows(
      projects: browser.projects,
      isBlocked: browser.isBlocked,
      opening: opening,
      missing: missing,
    ) { project in
      Task { await locate(project) }
    }
    .task { await browser.run() }
  }

  private func locate(_ project: NearbyProject) async {
    opening = project.id
    missing = nil
    let located = await project.located()
    opening = nil
    if let located {
      open(located)
    } else {
      missing = project
    }
  }
}
