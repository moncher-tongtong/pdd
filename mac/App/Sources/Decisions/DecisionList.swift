import SwiftUI

/// 고른 묶음의 결정을 촘촘하게 늘어놓아요. J와 K, 화살표로 오르내려요.
struct DecisionList: View {
  let desk: DecisionDesk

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
    .overlay { ListNotice(desk: desk) }
    .safeAreaBar(edge: .top) { TabPicker(desk: desk) }
    .onKey { key in
      switch key {
      case "j",
           .downArrow: desk.move(by: 1)
      case "k",
           .upArrow: desk.move(by: -1)
      default: return false
      }
      return true
    }
  }
}
