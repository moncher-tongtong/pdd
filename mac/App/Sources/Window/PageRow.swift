import SwiftUI

/// 화면 하나로 가는 줄이에요. 이미 보고 있으면 연 것을 닫고 처음으로 돌아가요.
struct PageRow: View {
  let page: Page
  let workspace: Workspace
  var count = 0

  var body: some View {
    Button {
      if page == .decisions, workspace.page == page {
        workspace.desk.open(.mine)
      }
      workspace.go(to: page)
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
    .buttonStyle(.quietRow(isSelected: isSelected))
  }

  /// 기능 화면에서 제품을 추려 보고 있으면 그 제품의 줄이 대신 골라져요.
  private var isSelected: Bool {
    page == workspace.page && (page != .features || workspace.trail.current.item == nil)
  }
}
