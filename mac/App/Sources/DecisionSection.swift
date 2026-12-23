import SwiftUI

/// 목록의 한 묶음이에요. 결정이 없으면 제목도 보이지 않아요.
struct DecisionSection: View {
  let title: String
  let decisions: [Decision]

  var body: some View {
    if !decisions.isEmpty {
      Section(title) {
        ForEach(decisions) { DecisionRow(decision: $0) }
      }
    }
  }
}
