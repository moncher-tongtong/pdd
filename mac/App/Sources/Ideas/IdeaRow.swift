import PDDApi
import SwiftUI

struct IdeaRow: View {
  let idea: Idea

  var body: some View {
    HStack(spacing: 10) {
      StatusGlyph(idea.stage.value1)
      Text(idea.label).layoutPriority(1)
      if let since = idea.summarizingSince {
        BusyNote(text: "AI가 정리하고 있어요", since: since).font(.callout)
      } else if let trouble = idea.trouble {
        Text(trouble.firstLine.inlineMarkdown).font(.callout).foregroundStyle(Theme.returned)
      } else {
        Text(idea.summary?.proposal ?? idea.body).font(.callout).foregroundStyle(.secondary)
      }
      Spacer(minLength: 12)
      if !idea.opinions.isEmpty {
        Label(idea.opinions.count.formatted(), systemImage: "text.bubble")
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .monospacedDigit()
          .help("의견 \(idea.opinions.count)개")
      }
      if let place = idea.place?.value1 {
        Chip(text: place.label, symbol: Page.map.symbol)
      }
      AvatarStack(names: idea.participants)
      DayText(at: idea.createdAt)
    }
    .accessibilityElement(children: .combine)
  }
}
