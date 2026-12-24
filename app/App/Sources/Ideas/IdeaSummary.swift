import PDDApi
import SwiftUI

/// AI가 정리한 문제와 제안, 기대예요. 정리하는 동안에는 지난 시간을, 정리하지 못했으면 까닭을 보여 줘요.
struct IdeaSummary: View {
  let idea: Idea
  let desk: IdeaDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Group {
        if let since = idea.summarizingSince {
          BusyNote(text: "AI가 정리하고 있어요", since: since)
        } else {
          Text("AI가 정리한 것").foregroundStyle(.secondary)
        }
      }
      .font(.callout.weight(.medium))
      if let trouble = idea.trouble {
        VStack(alignment: .leading, spacing: 10) {
          ReasonText(text: trouble).foregroundStyle(Theme.returned)
          Button { Task { await desk.summarize(idea.id) } } label: {
            BusyLabel(title: "다시 정리하기", isBusy: desk.errand.running?.action == .summarize)
          }
          .disabled(desk.errand.running != nil)
          RefusalLabel(reason: desk.refusal(of: .summarize, on: idea.id))
        }
      }
      if let summary = idea.summary {
        Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 20, verticalSpacing: 14) {
          SummaryLine(title: "문제", text: summary.problem)
          SummaryLine(title: "제안", text: summary.proposal)
          SummaryLine(title: "기대", text: summary.effect)
        }
        .opacity(idea.summarizingSince == nil ? 1 : 0.5)
      }
    }
  }
}

private struct SummaryLine: View {
  let title: String
  let text: String?
  @Narrow private var isNarrow

  var body: some View {
    if let text {
      let line = Group {
        Text(title).foregroundStyle(.secondary)
        Text(text).font(.title3).lineSpacing(5)
      }
      Group {
        if isNarrow {
          VStack(alignment: .leading, spacing: 4) { line }
        } else {
          GridRow { line }
        }
      }
      .accessibilityElement(children: .combine)
    }
  }
}
