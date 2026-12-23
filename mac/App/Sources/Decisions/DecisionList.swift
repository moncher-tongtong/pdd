import SwiftUI

/// 고른 묶음의 결정을 촘촘하게 늘어놓아요. J와 K, 화살표로 오르내려요.
struct DecisionList: View {
  let desk: DecisionDesk
  /// 다른 곳에서 글자를 적는 동안에는 J와 K를 받지 않아요.
  let isTyping: Bool
  @FocusState private var isFocused: Bool

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(spacing: 1) {
          ForEach(desk.shown) { decision in
            Button { desk.select(decision.id) } label: { DecisionRow(decision: decision) }
              .buttonStyle(.quietRow(isSelected: decision.id == desk.selection))
          }
        }
        .padding(.horizontal, 8)
        .padding(.top, 4)
      }
      .onChange(of: desk.selection) { _, selection in proxy.scrollTo(selection) }
    }
    .scrollEdgeEffectStyle(.soft, for: .top)
    .focusable()
    .focusEffectDisabled()
    .focused($isFocused)
    .onKeyPress(keys: ["j", .downArrow]) { _ in move(by: 1) }
    .onKeyPress(keys: ["k", .upArrow]) { _ in move(by: -1) }
    .overlay { ListNotice(desk: desk) }
    .safeAreaBar(edge: .top) { TabPicker(desk: desk) }
    .onAppear { isFocused = true }
    .onChange(of: isTyping) {
      if !isTyping {
        isFocused = true
      }
    }
  }

  private func move(by offset: Int) -> KeyPress.Result {
    desk.move(by: offset)
    return .handled
  }
}
