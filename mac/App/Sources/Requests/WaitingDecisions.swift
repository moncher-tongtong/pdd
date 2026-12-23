import PDDApi
import SwiftUI

/// 이 요청에서 내가 정해야 다음으로 가는 결정이에요. 누르면 그 결정을 열어요.
struct WaitingDecisions: View {
  let requestId: String
  let workspace: Workspace

  private var decisions: [Decision] {
    (workspace.desk.queue.decisions ?? []).filter { $0.mine && $0.requestId == requestId }
  }

  var body: some View {
    ForEach(decisions) { decision in
      Button { workspace.open(decision.id, on: .decisions) } label: {
        HStack(spacing: 10) {
          Image(systemName: Page.decisions.symbol)
            .foregroundStyle(Theme.waiting)
            .accessibilityHidden(true)
          VStack(alignment: .leading, spacing: 2) {
            Text("내 결정을 기다려요").fontWeight(.medium)
            Text(decision.ask?.question ?? decision.topic)
              .font(.callout)
              .foregroundStyle(.secondary)
              .multilineTextAlignment(.leading)
          }
          Spacer(minLength: 12)
          Text("결정하러 가기").font(.callout)
          Image(systemName: "chevron.right")
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .accessibilityHidden(true)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(Theme.waiting.opacity(0.12), in: .rect(cornerRadius: 10))
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
    }
  }
}
