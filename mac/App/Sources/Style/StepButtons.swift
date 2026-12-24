import SwiftUI

/// 목록에서 연 것의 앞과 뒤로 옮겨 가요. 좁은 창에서는 제목이 보이게 몇 번째인지를 적지 않아요.
struct StepButtons: ToolbarContent {
  /// 목록의 몇 번째를 열었는지예요. 목록에 없는 것을 열었으면 없어요.
  let position: Int?
  let count: Int
  let move: (Int) -> Void
  @Environment(\.horizontalSizeClass) private var width

  var body: some ToolbarContent {
    ToolbarItemGroup {
      if let position, width != .compact {
        Text("\(position + 1) / \(count)")
          .font(.callout)
          .foregroundStyle(.secondary)
          .monospacedDigit()
          .padding(.horizontal, 6)
      }
      Button("이전", systemImage: "chevron.up") { move(-1) }
        .disabled(position == nil || position == 0)
      Button("다음", systemImage: "chevron.down") { move(1) }
        .disabled(position == nil || position == count - 1)
    }
  }
}
