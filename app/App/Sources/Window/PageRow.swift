import SwiftUI

/// 화면 하나로 가는 줄이에요.
struct PageRow: View {
  let page: Page
  let window: WindowDesk
  var count = 0

  var body: some View {
    Button { window.choose(page) } label: {
      HStack(spacing: 8) {
        Image(systemName: page.symbol).glyphColumn().foregroundStyle(.secondary)
          .accessibilityHidden(true)
        Text(page.title)
        Spacer()
        if count > 0 {
          RowCount(count: count)
        }
      }
    }
    .buttonStyle(.quietRow(isSelected: isSelected))
  }

  /// 기능 화면에서 제품을 추려 보고 있으면 그 제품의 줄이 대신 골라져요.
  private var isSelected: Bool {
    page == window.page && (page != .features || window.trail.current.item == nil)
  }
}
