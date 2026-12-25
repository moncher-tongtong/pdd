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
  @Narrow private var isNarrow
  @Low private var isLow

  var body: some View {
    let row = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4))
      : AnyLayout(HStackLayout(spacing: 10))
    VStack(alignment: .leading, spacing: 10) {
      TextField("이름", text: $draft.label, prompt: Text(kind.labelPrompt))
        .textFieldStyle(.plain)
        .font(.naming)
        .focused($focused, equals: .label)
        .onSubmit { focused = .body }
        .frame(minHeight: Device.hitSize)
        .fieldRoom { focused = .label }
      ProseField(
        title: "본문",
        prompt: kind.bodyPrompt,
        text: $draft.body,
        lines: 6 ... 16,
        isEndless: isNarrow || isLow,
        lineHeight: 23,
      )
      .font(.title3)
      .focused($focused, equals: .body)
      row {
        if let place = draft.place {
          HStack(spacing: 4) {
            Chip(text: place.label, symbol: Page.map.symbol)
            DetachButton(title: "기능 맵 위치 지우기") { draft.place = nil }
          }
        }
        FigmaChip(address: $draft.figma)
      }
    }
    .onPlaced { focused = draft.label.isBlank ? .label : .body }
  }
}
