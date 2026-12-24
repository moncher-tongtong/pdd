import PDDApi
import SwiftUI

/// 이 요청에서 사람이 정해야 다음으로 가는 결정이에요. 다른 사람이 정할 물음은 누구를 기다리는지 알려요. 누르면 그 결정을 열어요.
struct WaitingDecisions: View {
  let requestId: String
  let workspace: Workspace

  private var decisions: [Decision] {
    (workspace.desk.queue.decisions ?? [])
      .filter { $0.requestId == requestId && $0.state == .waiting && ($0.mine || $0.ask != nil) }
  }

  var body: some View {
    ForEach(decisions) { decision in
      Button { workspace.open(decision.id, on: .decisions) } label: {
        HStack(spacing: 10) {
          Image(systemName: Page.decisions.symbol)
            .foregroundStyle(Theme.waiting)
            .accessibilityHidden(true)
          VStack(alignment: .leading, spacing: 2) {
            Text(decision.mine ? "내 결정을 기다려요" : "\(waited(in: decision))의 결정을 기다려요")
              .fontWeight(.medium)
            Text(decision.ask?.question ?? decision.topic)
              .font(.callout)
              .foregroundStyle(.secondary)
              .multilineTextAlignment(.leading)
          }
          Spacer(minLength: 12)
          if decision.mine {
            WideOnly { Text("결정하러 가기").font(.callout) }
          }
          Image(systemName: "chevron.right")
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .accessibilityHidden(true)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(Theme.waiting.opacity(decision.mine ? 0.12 : 0), in: .rect(cornerRadius: 10))
        .overlay {
          if !decision.mine {
            RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline)
          }
        }
        .contentShape(.rect)
      }
      .buttonStyle(.touch(.plain))
    }
  }

  /// 아직 결정하지 않은 역할이나 사람이에요.
  private func waited(in decision: Decision) -> String {
    decision.needs.filter { $0.done < $0.count }.map(\.label).joined(separator: ", ")
  }
}
