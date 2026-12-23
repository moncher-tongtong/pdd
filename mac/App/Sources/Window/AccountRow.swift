import PDDApi
import SwiftUI

/// 누구로 쓰고 있는지예요. 아직 계정이 없으면 만들게 해요.
struct AccountRow: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    if let name = session.visit?.name {
      Menu {
        Button("설정…") { workspace.go(to: .settings) }
        Divider()
        Button("로그아웃") { Task { await session.signOut() } }
      } label: {
        HStack(spacing: 8) {
          Avatar(name: name)
          Text(name).lineLimit(1)
          Spacer(minLength: 0)
        }
      }
      .menuStyle(.button)
      .menuIndicator(.hidden)
      .buttonStyle(.quietRow(isSelected: workspace.page == .settings))
    } else {
      Button { session.postponesAccount = false } label: {
        HStack(spacing: 8) {
          Image(systemName: "person.crop.circle.badge.plus").frame(width: 16)
            .accessibilityHidden(true)
          Text("계정 만들기")
        }
      }
      .buttonStyle(.quietRow(isSelected: false))
    }
  }
}
