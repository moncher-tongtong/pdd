import SwiftUI

/// 고친 PRD를 저장하거나 그만둬요. 저장하지 못하면 그 까닭을 보여 주고 적던 것은 그대로 둬요.
struct PrdSaveBar: View {
  let desk: PrdDesk
  @State private var asksToDiscard = false
  @State private var showsNewer = false
  @Narrow private var isNarrow

  private var isBusy: Bool {
    desk.errand.running == .save
  }

  var body: some View {
    let row = isNarrow
      ? AnyLayout(VStackLayout(alignment: .trailing, spacing: 8))
      : AnyLayout(WrapRow())
    VStack(alignment: .leading, spacing: 10) {
      if let newer = desk.newer, !isBusy {
        WrapRow {
          Group {
            if let refusal = desk.errand.refusal {
              RefusalLabel(reason: refusal)
            } else {
              Text("고치는 사이에 PRD가 바뀌었어요.")
            }
          }
          .frame(minWidth: 160, maxWidth: .infinity, alignment: .leading)
          Button("바뀐 PRD 보기") { showsNewer = true }
        }
        .sheet(isPresented: $showsNewer) { NewerPrd(prd: newer, desk: desk) }
      } else {
        RefusalLabel(reason: desk.errand.refusal)
      }
      row {
        Text(
          desk.isFilled
            ? "내용을 바꾸면 앞서 한 확정을 다시 받아요."
            : "규칙과 화면, 정한 것의 빈칸을 채우거나 줄을 빼요."
        )
        .font(.callout)
        .foregroundStyle(.secondary)
        .frame(minWidth: 160, maxWidth: .infinity, alignment: .leading)
        HStack(spacing: isNarrow ? 20 : 8) {
          Button(action: cancel) { KeyLabel(title: "취소", keys: "Esc") }
            .buttonStyle(.touch(.plain))
            .keyboardShortcut(.cancelAction)
            .disabled(isBusy)
          SubmitButton(title: "저장하기", isBusy: isBusy) { await desk.save() }
            .mainButton()
            .disabled(!desk.isFilled || isBusy)
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
      }
    }
    .floatingBar()
    .confirmationDialog(
      "고치던 것을 버릴까요?",
      isPresented: $asksToDiscard,
      titleVisibility: .visible,
    ) {
      Button("버리기", role: .destructive, action: desk.discard)
      Button("계속 고치기", role: .cancel) {}
    } message: {
      Text("적던 내용은 되살릴 수 없어요.")
    }
  }

  private func cancel() {
    if desk.editing?.isChanged == true {
      asksToDiscard = true
    } else {
      desk.discard()
    }
  }
}
