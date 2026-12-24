import PDDApi
import SwiftUI

struct RequestRow: View {
  let request: Request

  var body: some View {
    ListLine {
      StatusGlyph(request.phase.value1, label: request.phaseLabel)
    } title: {
      Text(request.label)
    } note: {
      if let note = request.note?.value1 {
        RequestNote(note: note)
      }
    } details: {
      if request.deployNow {
        Image(systemName: "bolt.fill")
          .font(.caption)
          .foregroundStyle(.secondary)
          .accessibilityLabel("즉시 배포")
          .help("즉시 배포")
      }
      WideOnly {
        if let place = request.place?.value1 {
          Chip(text: place.label, symbol: Page.map.symbol)
        }
      }
      AvatarStack(names: request.participants)
    } tail: {
      DayText(at: request.createdAt)
    }
    .accessibilityElement(children: .combine)
  }
}
