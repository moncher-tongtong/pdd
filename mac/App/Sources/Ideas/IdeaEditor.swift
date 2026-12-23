import PDDApi
import SwiftUI

/// 올린 아이디어를 고쳐요. 저장하면 AI가 처음부터 다시 정리해요.
struct IdeaEditor: View {
  let idea: Idea
  let desk: IdeaDesk
  @State private var draft: Draft
  @Environment(\.dismiss) private var dismiss

  init(idea: Idea, desk: IdeaDesk) {
    self.idea = idea
    self.desk = desk
    _draft = State(initialValue: Draft(idea))
  }

  var body: some View {
    let isBusy = desk.errand.running?.action == .edit
    VStack(alignment: .leading, spacing: 16) {
      Text("저장하면 AI가 다시 정리해요. 의견과 참여자는 그대로예요.")
        .font(.callout)
        .foregroundStyle(.secondary)
      DraftFields(draft: $draft, kind: .idea).disabled(isBusy)
      Theme.hairline.frame(height: 1).padding(.horizontal, -20)
      HStack(spacing: 10) {
        RefusalLabel(reason: desk.refusal(of: .edit, on: idea.id))
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .buttonBorderShape(.capsule)
          .keyboardShortcut(.cancelAction)
        SubmitButton(title: "저장하기", isBusy: isBusy) {
          if await desk.edit(idea.id, to: draft) {
            dismiss()
          }
        }
        .buttonStyle(.borderedProminent)
        .disabled(!draft.isReady || isBusy)
      }
    }
    .padding(20)
    .frame(width: 750)
  }
}
