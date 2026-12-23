import SwiftUI

/// 고른 묶음의 결정을 촘촘하게 늘어놓아요.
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
    .safeAreaBar(edge: .top) { TabPicker(desk: desk) }
  }
}
