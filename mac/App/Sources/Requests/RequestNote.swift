import PDDApi
import SwiftUI

/// 요청이 지금 무엇을 하거나 기다리는지예요.
struct RequestNote: View {
  let note: Components.Schemas.StatusNoteDto

  var body: some View {
    switch note.tone.value1 {
    case .busy: BusyNote(text: note.text, since: note.since)
    case .stuck: Text(note.text).foregroundStyle(Theme.returned)
    case .waiting: Text(note.text).foregroundStyle(.secondary)
    }
  }
}
