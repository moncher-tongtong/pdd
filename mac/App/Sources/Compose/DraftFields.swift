import PDDApi
import SwiftUI

/// 이름과 본문을 테두리 없이 적고, 붙인 것을 아래에 칩으로 둬요.
struct DraftFields: View {
  private enum Field {
    case label
    case body
  }

  @Binding var draft: Draft
  let kind: Composing.Kind
  @FocusState private var focused: Field?

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      TextField("이름", text: $draft.label, prompt: Text(kind.labelPrompt))
        .textFieldStyle(.plain)
        .font(.system(size: 18, weight: .semibold))
        .focused($focused, equals: .label)
        .onSubmit { focused = .body }
      ProseField(
        title: "본문",
        prompt: kind.bodyPrompt,
        text: $draft.body,
        lines: 6 ... 16,
        lineHeight: 23,
      )
      .font(.title3)
      .focused($focused, equals: .body)
      HStack(spacing: 10) {
        if let place = draft.place {
          HStack(spacing: 4) {
            Chip(text: place.label, symbol: Page.map.symbol)
            DetachButton(title: "자리 떼기") { draft.place = nil }
          }
        }
        FigmaChip(address: $draft.figma)
      }
    }
    .onAppear { focused = draft.label.isBlank ? .label : .body }
  }
}
