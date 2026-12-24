import SwiftUI

/// 새 아이디어나 작업을 적어서 올려요. 닫아도 적던 글이 남아요. 올리는 동안에는 닫지 못해서, 올리지 못한 까닭을 놓치지 않아요.
struct ComposeSheet: View {
  let composing: Composing
  let workspace: Workspace
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    @Bindable var composer = workspace.composer
    let isBusy = composer.errand.running != nil
    VStack(alignment: .leading, spacing: 16) {
      HStack(spacing: 6) {
        ForEach(Composing.Kind.allCases, id: \.self) { kind in
          Button(kind.label, systemImage: kind.symbol) { workspace.composing?.kind = kind }
            .buttonStyle(.pill(isSelected: kind == composing.kind))
            .disabled(isBusy)
        }
        Text(composing.kind.guide).font(.callout).foregroundStyle(.secondary).padding(.leading, 6)
        Spacer()
        Button("닫기", systemImage: "xmark") { dismiss() }
          .labelStyle(.iconOnly)
          .buttonStyle(.plain)
          .foregroundStyle(.secondary)
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
      }
      DraftFields(draft: $composer.draft, kind: composing.kind).disabled(isBusy)
      Theme.hairline.frame(height: 1).padding(.horizontal, -20)
      HStack {
        RefusalLabel(reason: composer.errand.refusal)
        Spacer()
        SubmitButton(title: composing.kind.verb, isBusy: isBusy, submit: submit)
          .buttonStyle(.borderedProminent)
          .disabled(!composer.draft.isReady || isBusy)
      }
    }
    .padding(20)
    .frame(width: 750)
    .interactiveDismissDisabled(isBusy)
    .onAppear { composer.open(at: composing.place) }
  }

  private func submit() async {
    switch composing.kind {
    case .idea:
      if await workspace.composer.propose() {
        dismiss()
      }

    case .work:
      if let id = await workspace.composer.start() {
        dismiss()
        workspace.openChat(of: id)
      }
    }
  }
}
