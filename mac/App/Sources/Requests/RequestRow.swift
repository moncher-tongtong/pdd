import PDDApi
import SwiftUI

struct RequestRow: View {
  let request: Request

  var body: some View {
    HStack(spacing: 10) {
      StatusGlyph(request.phase.value1)
      Text(request.label).layoutPriority(1)
      if let note = request.note?.value1 {
        RequestNote(note: note).font(.callout)
      }
      Spacer(minLength: 12)
      if request.deployNow {
        Image(systemName: "bolt.fill")
          .font(.caption)
          .foregroundStyle(.secondary)
          .accessibilityLabel("즉시 배포")
          .help("즉시 배포")
      }
      if let place = request.place?.value1 {
        Chip(text: place.label, symbol: Page.map.symbol)
      }
      AvatarStack(names: request.participants)
      DayText(at: request.createdAt)
    }
    .accessibilityElement(children: .combine)
  }
}
