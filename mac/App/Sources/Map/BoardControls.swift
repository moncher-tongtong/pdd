import SwiftUI

/// 판을 키우고 줄이고 전체가 보이게 맞춰요.
struct BoardControls: View {
  let remote: BoardRemote

  var body: some View {
    HStack(spacing: 2) {
      button("줄이기", symbol: "minus") { remote.scroller?.zoom(by: 1 / 1.25) }
      button("키우기", symbol: "plus") { remote.scroller?.zoom(by: 1.25) }
      button("전체 보기", symbol: "arrow.up.left.and.arrow.down.right") { remote.scroller?.fit() }
    }
    .padding(3)
    .glassEffect(.regular, in: .capsule)
    .padding(12)
    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
  }

  private func button(
    _ title: String,
    symbol: String,
    action: @escaping () -> Void,
  ) -> some View {
    Button(action: action) {
      Label(title, systemImage: symbol)
        .labelStyle(.iconOnly)
        .frame(width: Device.hitSize ?? 26, height: Device.hitSize ?? 22)
        .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .foregroundStyle(.secondary)
    .help(title)
  }
}
