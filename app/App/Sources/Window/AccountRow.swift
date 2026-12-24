import PDDServerApi
import SwiftUI

/// 누구로 쓰고 있는지예요.
struct AccountRow: View {
  let session: Session
  let window: WindowDesk

  var body: some View {
    if let me = session.me {
      Menu {
        Button("설정…") { window.go(to: .settings) }
        Divider()
        Button("로그아웃") { Task { await session.signOut() } }
      } label: {
        HStack(spacing: 8) {
          Avatar(name: me.name).accessibilityHidden(true)
          Text(me.name).lineLimit(1)
          Spacer(minLength: 0)
        }
      }
      .menuStyle(.button)
      .menuIndicator(.hidden)
      .buttonStyle(.quietRow(isSelected: window.page == .settings))
    }
  }
}
