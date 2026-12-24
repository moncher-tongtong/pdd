import SwiftUI
@testable import PDD

/// 메뉴 막대처럼 앞에 있는 창에서 시킬 수 있는 것을 읽어요.
@MainActor
final class WindowReach {
  struct Menu: View {
    @FocusedValue(WindowDesk.self) private var window
    @FocusedBinding(\.showsCommands) private var showsCommands
    let reach: WindowReach

    var body: some View {
      Color.clear
        .onChange(of: window.map(ObjectIdentifier.init), initial: true) { read() }
        .onChange(of: showsCommands, initial: true) { read() }
    }

    private func read() {
      reach.window = window
      reach.showsCommands = showsCommands
    }
  }

  private(set) var window: WindowDesk?
  private(set) var showsCommands: Bool?
}
