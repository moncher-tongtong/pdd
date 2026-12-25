import PDDApi
import SwiftUI

struct IdeaRow: View {
  let idea: Idea

  var body: some View {
    ListLine {
      StatusGlyph(idea.stage.value1, label: idea.stageLabel)
    } title: {
      Text(idea.label)
    } note: {
      if let since = idea.summarizingSince {
        BusyNote(text: "AI가 요약하고 있어요", since: since)
      } else if let problem = idea.problem {
        Text(problem.firstLine.inlineMarkdown).foregroundStyle(Theme.returned)
      } else {
        Text(idea.summary?.proposal ?? idea.body).foregroundStyle(.secondary)
      }
    } details: {
      if !idea.opinions.isEmpty {
        Label(idea.opinions.count.formatted(), systemImage: "text.bubble")
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .monospacedDigit()
          .help("의견 \(idea.opinions.count)개")
      }
      WideOnly {
        if let place = idea.place?.value1 {
          Chip(text: place.label, symbol: Page.map.symbol)
        }
      }
      AvatarStack(names: idea.participants)
    } tail: {
      DayText(at: idea.createdAt)
    }
    .accessibilityElement(children: .combine)
  }
}
