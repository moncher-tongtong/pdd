import PDDApi
import SwiftUI

/// 이 요청에서 사람이 정해야 다음으로 가는 결정이에요. 다른 사람이 정할 물음은 누구를 기다리는지 알려요. 누르면 그 결정을 열어요.
struct WaitingDecisions: View {
  let decisions: [WaitingDecision]
  let window: WindowDesk

  var body: some View {
    ForEach(decisions) { decision in
      Button { window.open(decision.id, on: .decisions) } label: {
        HStack(spacing: 10) {
          Image(systemName: Page.decisions.symbol)
            .foregroundStyle(Theme.waiting)
            .accessibilityHidden(true)
          VStack(alignment: .leading, spacing: 2) {
            Text(title(of: decision)).fontWeight(.medium)
            Text(decision.ask?.value1.question ?? decision.topic)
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

  private func title(of decision: WaitingDecision) -> String {
    if !decision.mine, let waited = decision.waited {
      "\(waited)의 결정을 기다려요"
    } else {
      "내 결정을 기다려요"
    }
  }
}
