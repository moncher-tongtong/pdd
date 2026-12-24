import PDDApi
import SwiftUI

/// 요청이 지금 무엇을 하거나 기다리는지예요. 까닭에 이어지는 도구의 말은 길어서 구현 과정에서 봐요.
struct RequestNote: View {
  let note: Components.Schemas.StatusNoteDto

  var body: some View {
    switch note.tone.value1 {
    case .busy: BusyNote(text: note.text, since: note.since)
    case .stuck: Text(note.text.firstLine.inlineMarkdown).foregroundStyle(Theme.returned)
    case .waiting: Text(note.text.firstLine.inlineMarkdown).foregroundStyle(.secondary)
    }
  }
}
