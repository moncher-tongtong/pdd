import SwiftUI

/// 고른 결정의 본문과 속성이에요.
struct DetailColumn: View {
  let desk: DecisionDesk

  var body: some View {
    HStack(alignment: .top, spacing: 0) {
      if let decision = desk.current {
        DecisionDetail(decision: decision, desk: desk).id(decision.id)
        if desk.showsProperties {
          PropertyPanel(decision: decision)
            .frame(width: 236)
            .transition(.move(edge: .trailing).combined(with: .opacity))
        }
      } else {
        Text("고른 결정이 없어요")
          .foregroundStyle(.tertiary)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .frame(minWidth: 620, minHeight: 420)
    .animation(.snappy(duration: 0.2), value: desk.showsProperties)
    .toolbar {
      ToolbarItemGroup {
        if let position = desk.position {
          Text("\(position + 1) / \(desk.shown.count)")
            .font(.callout)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .padding(.horizontal, 6)
        }
        Button("이전 결정", systemImage: "chevron.up") { desk.move(by: -1) }
          .disabled(desk.position == nil || desk.position == 0)
        Button("다음 결정", systemImage: "chevron.down") { desk.move(by: 1) }
          .disabled(desk.position == nil || desk.position == desk.shown.count - 1)
      }
      ToolbarSpacer(.fixed)
      ToolbarItem {
        Button("속성", systemImage: "sidebar.trailing") { desk.showsProperties.toggle() }
      }
    }
  }
}
