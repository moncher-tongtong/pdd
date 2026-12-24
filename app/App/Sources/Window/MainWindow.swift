import SwiftUI

/// 창의 크기에 맞는 배치로 화면을 보여 줘요. 배치가 바뀌어도 보던 자리는 `Workspace`에 남아요.
struct MainWindow: View {
  let session: Session
  @Bindable var workspace: Workspace
  @State private var takesKeys = true
  @Environment(\.horizontalSizeClass) private var width
  @Environment(\.verticalSizeClass) private var height

  var body: some View {
    let arrangement = Arrangement(width: width, height: height)
    // 탭 배치에서는 찾기도 탭이라서 뒤의 화면을 끄지 않아요.
    let showsPalette = arrangement == .sidebar && workspace.showsCommands
    Group {
      if workspace.arrangement == arrangement {
        switch arrangement {
        case .sidebar: SidebarWindow(session: session, workspace: workspace)
        case .tabs: TabWindow(session: session, workspace: workspace)
        }
      } else {
        // `arrange`가 펼친 것을 거두기 전에 탭 배치가 뜨면, 올라오다 만 빈 시트가 남아요.
        Theme.surface.ignoresSafeArea()
      }
    }
    .modifier(WindowKeys(workspace: workspace))
    .modifier(FollowsNotices(workspace: workspace))
    .disabled(showsPalette)
    .overlay(alignment: .top) {
      if showsPalette {
        CommandPalette(workspace: workspace)
      }
    }
    // 탭 배치에서는 아래에 탭과 결정하는 막대가 있어서 가리지 않게 위에서 내려와요.
    .toast(of: workspace, at: arrangement == .tabs ? .top : .bottomTrailing)
    .animation(.snappy(duration: 0.12), value: workspace.showsCommands)
    .animation(.snappy(duration: 0.2), value: workspace.toaster.toast?.id)
    .sheet(item: $workspace.composing) { ComposeSheet(composing: $0, workspace: workspace) }
    .onTakingKeys { takesKeys = $0 }
    .focusedSceneValue(takesKeys && !workspace.showsCommands ? workspace : nil)
    .focusedSceneValue(\.showsCommands, takesKeys ? $workspace.showsCommands : nil)
    .task { await workspace.follow() }
    .onChange(of: arrangement, initial: true) { workspace.arrange(arrangement) }
    .onChange(of: workspace.desk.shown.first?.id) { workspace.selectFirstDecision() }
    .onChange(of: workspace.desk.queue.decisions) { workspace.followOpenDecision() }
    .onChange(of: workspace.desk.selection) { workspace.followSelection() }
  }
}
