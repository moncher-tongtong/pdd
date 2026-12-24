import PDDServerApi
import SwiftUI

/// 새 아이디어나 작업을 적어서 올려요. 닫아도 적던 글이 남아요. 올리는 동안에는 닫지 못해서, 올리지 못한 까닭을 놓치지 않아요.
struct ComposeSheet: View {
  let composing: Composing
  let window: WindowDesk
  @Environment(\.dismiss) private var dismiss
  @Narrow private var isNarrow

  var body: some View {
    @Bindable var composer = window.composer
    let isBusy = composer.errand.running != nil
    SheetForm(width: 750, isDivided: true) {
      HStack(spacing: 6) {
        PillRow {
          ForEach(Composing.Kind.allCases, id: \.self) { kind in
            Button(kind.label, systemImage: kind.symbol) { window.composing?.kind = kind }
              .buttonStyle(.pill(isSelected: kind == composing.kind))
              .disabled(isBusy)
          }
        }
        .layoutPriority(1)
        if !isNarrow {
          guide.padding(.leading, 6)
        }
        Spacer()
        Button("닫기", systemImage: "xmark") { dismiss() }
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.plain))
          .foregroundStyle(.secondary)
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
      }
      if isNarrow {
        guide
      }
      if window.workspace.showsProjects {
        ComposedProject(window: window).disabled(isBusy)
      }
      DraftFields(draft: $composer.draft, kind: composing.kind).disabled(isBusy)
    } actions: {
      HStack {
        RefusalLabel(reason: composer.errand.refusal)
        Spacer()
        SubmitButton(title: composing.kind.verb, isBusy: isBusy, submit: submit)
          .buttonStyle(.prominent)
          .disabled(!composer.draft.isReady || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { composer.open(in: window.project, at: composing.place) }
  }

  private var guide: some View {
    Text(composing.kind.guide).font(.callout).foregroundStyle(.secondary)
  }

  private func submit() async {
    let composer = window.composer
    switch composing.kind {
    case .idea:
      if await composer.propose() {
        dismiss()
      }

    case .work:
      if let id = await composer.start() {
        dismiss()
        window.openChat(of: id, in: composer.project.live.project)
      }
    }
  }
}
