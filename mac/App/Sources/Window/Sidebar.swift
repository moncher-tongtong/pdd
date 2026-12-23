import PDDApi
import SwiftUI

/// 볼 화면을 골라요. 내용보다 눈에 띄지 않게 흐리게 둬요.
struct Sidebar: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      ProjectMenu(name: session.visit?.project ?? "").padding(.bottom, 6)
      Button { workspace.showsCommands = true } label: {
        HStack(spacing: 8) {
          Image(systemName: "magnifyingglass").frame(width: 16).accessibilityHidden(true)
          Text("찾기")
          Spacer()
          KeyHint(keys: "⌘K")
        }
        .foregroundStyle(.secondary)
      }
      .buttonStyle(.quietRow(isSelected: false))
      .padding(.bottom, 12)

      heading("만드는 일")
      row(.decisions, count: workspace.desk.queue.mineCount) { workspace.desk.open(.mine) }
      heading("제품").padding(.top, 12)
      row(.map)
      Spacer()
      ConnectionNotice(status: workspace.live.status)
      AccountRow(session: session, workspace: workspace)
    }
    .padding(10)
  }

  private func heading(_ title: String) -> some View {
    Text(title)
      .font(.subheadline)
      .foregroundStyle(.tertiary)
      .padding(.horizontal, 8)
      .padding(.bottom, 2)
  }

  /// 이미 보고 있는 화면을 다시 누르면 `again`을 해요.
  private func row(_ page: Page, count: Int = 0, again: @escaping () -> Void = {}) -> some View {
    Button {
      if workspace.page == page {
        again()
      }
      workspace.page = page
    } label: {
      HStack(spacing: 8) {
        Image(systemName: page.symbol).frame(width: 16).foregroundStyle(.secondary)
          .accessibilityHidden(true)
        Text(page.title)
        Spacer()
        if count > 0 {
          Text(count, format: .number)
            .font(.callout)
            .foregroundStyle(.secondary)
            .monospacedDigit()
        }
      }
    }
    .buttonStyle(.quietRow(isSelected: page == workspace.page))
  }
}
