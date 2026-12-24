import PDDApi
import SwiftUI

/// 고른 묶음의 결정을 촘촘하게 늘어놓아요.
struct DecisionList: View {
  let workspace: Workspace
  @Narrow private var isNarrow

  var body: some View {
    let desk = workspace.desk
    let isBesideDetail = workspace.arrangement == .sidebar
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(spacing: 1) {
          ForEach(desk.shown) { decision in
            Button { workspace.open(decision.id, on: .decisions) } label: {
              DecisionRow(decision: decision)
            }
            .buttonStyle(.quietRow(isSelected: isBesideDetail && decision.id == desk.selection))
            .rowActions {
              Button("AI에게 물어보기", systemImage: "bubble.left.and.text.bubble.right") {
                workspace.open(decision.id, on: .decisions)
                desk.panel.show(.chat)
              }
              Button("PRD 열기", systemImage: Page.requests.symbol) {
                workspace.openRequest(of: decision)
              }
            }
          }
        }
        .padding(.horizontal, isNarrow ? 12 : 8)
        .padding(.top, 4)
      }
      .swipesRows()
      .onChange(of: desk.selection) { _, selection in proxy.scrollTo(selection) }
    }
    .scrollEdgeEffectStyle(.soft, for: .top)
    .safeAreaBar(edge: .top) { TabPicker(desk: desk) }
  }
}
