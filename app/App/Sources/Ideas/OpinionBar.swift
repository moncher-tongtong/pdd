import PDDApi
import SwiftUI

/// 의견을 적어서 더해요.
struct OpinionBar: View {
  let idea: Idea
  /// 지금 의견을 낼 수 없는 까닭이에요.
  let blocked: String?
  let desk: IdeaDesk
  let onAdded: () -> Void
  @FocusState private var isFocused: Bool
  @Narrow private var isNarrow

  private var text: Binding<String> {
    Binding { desk.opinion(on: idea.id) } set: { desk.write($0, on: idea.id) }
  }

  var body: some View {
    let isBusy = desk.errand.running?.action == .opine
    VStack(alignment: .leading, spacing: 10) {
      if let blocked {
        Text(blocked).foregroundStyle(.secondary)
      }
      RefusalLabel(reason: desk.refusal(of: .opine, on: idea.id))
      WrapRow(alignment: .bottom) {
        ProseField(
          title: "의견",
          prompt: isNarrow ? "의견을 적어 주세요" : "의견을 적어 주세요. 컨펌하면 PRD를 쓸 때 AI에게 전달해요",
          text: text,
          lines: 1 ... 10,
          lineHeight: 19,
        )
        .font(.body)
        .focused($isFocused)
        .onKeyPress(.escape) {
          isFocused = false
          return .handled
        }
        .disabled(blocked != nil || isBusy)
        .frame(minWidth: 180)
        .padding(.bottom, 1)
        HStack(spacing: 12) {
          if isNarrow {
            Button("의견 남기기", systemImage: "arrow.up") { Task { await add() } }
              .labelStyle(.iconOnly)
              .buttonStyle(.touch(.prominent))
              .buttonBorderShape(.circle)
          } else {
            if !isFocused, text.wrappedValue.isEmpty, blocked == nil {
              KeyHint(keys: "M")
            }
            SubmitButton(title: "의견 남기기", isBusy: isBusy, submit: add)
          }
        }
        .disabled(
          desk.opinion(on: idea.id).isBlank || blocked != nil || desk.errand.running != nil
        )
        .frame(maxWidth: .infinity, alignment: .trailing)
      }
    }
    .fieldRoom { isFocused = true }
    .floatingBar()
    .onKey { key in
      guard key == "m" else { return false }
      isFocused = true
      return true
    }
  }

  private func add() async {
    if await desk.opine(on: idea.id) {
      onAdded()
    }
  }
}
