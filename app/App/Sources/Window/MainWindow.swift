import PDDServerApi
import SwiftUI

/// 창의 크기에 맞는 배치로 화면을 보여 줘요. 배치가 바뀌어도 보던 자리는 `WindowDesk`에 남아요.
struct MainWindow: View {
  let session: Session
  @Bindable var window: WindowDesk
  @State private var takesKeys = true
  @Environment(\.horizontalSizeClass) private var width
  @Environment(\.verticalSizeClass) private var height

  var body: some View {
    let arrangement = Arrangement(width: width, height: height)
    // 탭 배치에서는 찾기도 탭이라서 뒤의 화면을 끄지 않아요.
    let showsPalette = arrangement == .sidebar && window.showsCommands
    Group {
      if window.arrangement == arrangement {
        Group {
          switch arrangement {
          case .sidebar: SidebarWindow(session: session, window: window)
          case .tabs: TabWindow(session: session, window: window)
          }
        }
        // 배치가 바뀌면 연 것을 닫아서, 누른 알림은 배치를 정한 뒤에 열어요.
        .modifier(TakesNotices(window: window))
      } else {
        // `arrange`가 펼친 것을 거두기 전에 탭 배치가 뜨면, 올라오다 만 빈 시트가 남아요.
        Theme.surface.ignoresSafeArea()
      }
    }
    .modifier(WindowKeys(window: window))
    .disabled(showsPalette)
    .overlay(alignment: .top) {
      if showsPalette {
        CommandPalette(window: window)
      }
    }
    // 탭 배치에서는 아래에 탭과 결정하는 막대가 있어서 가리지 않게 위에서 내려와요.
    .toast(of: window, at: arrangement == .tabs ? .top : .bottomTrailing)
    .animation(.snappy(duration: 0.12), value: window.showsCommands)
    .animation(.snappy(duration: 0.2), value: window.toaster.toast?.id)
    .sheet(item: $window.composing) { ComposeSheet(composing: $0, window: window) }
    .modifier(PlaceSheets(session: session, window: window))
    .modifier(ArchiveRefusal(
      window: window,
      isCovered: window.placeSheet != nil || window.composing != nil
        || (arrangement == .tabs && window.showsSettingsSheet),
    ))
    .onTakingKeys { takesKeys = $0 }
    .focusedSceneValue(takesKeys && !window.showsCommands ? window : nil)
    .focusedSceneValue(\.showsCommands, takesKeys ? $window.showsCommands : nil)
    .task(id: window.workspace.id) { await window.follow() }
    .task(id: window.current) { await window.project.follow() }
    .onChange(of: arrangement, initial: true) { window.arrange(arrangement) }
    .onChange(of: window.desk.shown.first?.id) { window.desk.settle() }
    .onChange(of: window.desk.current?.id) { window.desk.settle() }
    .onChange(of: window.desk.selection) { window.followSelection() }
  }
}
