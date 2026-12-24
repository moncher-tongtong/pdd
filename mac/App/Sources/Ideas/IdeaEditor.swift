import PDDApi
import SwiftUI

/// 올린 아이디어를 고쳐요. 저장하면 AI가 처음부터 다시 정리해요.
struct IdeaEditor: View {
  let idea: Idea
  let desk: IdeaDesk
  @Environment(\.dismiss) private var dismiss

  /// 저장하거나 그만두면 고치던 글이 사라져서, 창이 닫히는 동안에는 아이디어에 적힌 것을 보여 줘요.
  private var draft: Binding<Draft> {
    Binding { desk.edits[idea.id] ?? Draft(idea) } set: { desk.edits[idea.id]? = $0 }
  }

  var body: some View {
    let isBusy = desk.errand.running?.action == .edit
    VStack(alignment: .leading, spacing: 16) {
      Text("저장하면 AI가 다시 정리해요. 의견과 참여자는 그대로예요.")
        .font(.callout)
        .foregroundStyle(.secondary)
      DraftFields(draft: draft, kind: .idea).disabled(isBusy)
      Theme.hairline.frame(height: 1).padding(.horizontal, -20)
      HStack(spacing: 10) {
        RefusalLabel(reason: desk.refusal(of: .edit, on: idea.id))
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .buttonBorderShape(.capsule)
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        SubmitButton(title: "저장하기", isBusy: isBusy) {
          await desk.saveEdit(of: idea.id)
        }
        .buttonStyle(.borderedProminent)
        .disabled(!draft.wrappedValue.isReady || isBusy)
      }
    }
    .padding(20)
    .frame(width: 750)
    .interactiveDismissDisabled(isBusy)
  }
}
