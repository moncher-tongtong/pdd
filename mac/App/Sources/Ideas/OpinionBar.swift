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
      HStack(alignment: .bottom, spacing: 12) {
        ProseField(
          title: "의견",
          prompt: "의견을 적어요. 컨펌하면 PRD를 쓸 때 전달해요",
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
        .padding(.bottom, 1)
        if !isFocused, text.wrappedValue.isEmpty, blocked == nil {
          KeyHint(keys: "M").padding(.bottom, 4)
        }
        SubmitButton(title: "의견 더하기", isBusy: isBusy) {
          if await desk.opine(on: idea.id) {
            onAdded()
          }
        }
        .disabled(desk.opinion(on: idea.id).isBlank || blocked != nil || desk.errand.running != nil)
      }
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
    .glassEffect(in: .rect(cornerRadius: 18))
    .overlay { RoundedRectangle(cornerRadius: 18).strokeBorder(Theme.hairline) }
    .frame(maxWidth: 680)
    .padding(.horizontal, 24)
    .padding(.bottom, 16)
    .onKey { key in
      guard key == "m" else { return false }
      isFocused = true
      return true
    }
  }
}
