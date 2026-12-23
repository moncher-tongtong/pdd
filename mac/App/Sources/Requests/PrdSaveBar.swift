import SwiftUI

/// 고친 PRD를 저장하거나 그만둬요. 저장하지 못하면 그 까닭을 보여 주고 적던 것은 그대로 둬요.
struct PrdSaveBar: View {
  let desk: PrdDesk
  @State private var asksToDiscard = false
  @State private var showsNewer = false

  private var isBusy: Bool {
    desk.errand.running == .save
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let newer = desk.newer, !isBusy {
        HStack {
          if desk.errand.refusal == nil {
            Text("고치는 사이에 PRD가 바뀌었어요.")
          }
          RefusalLabel(reason: desk.errand.refusal)
          Spacer()
          Button("바뀐 PRD 보기") { showsNewer = true }
        }
        .sheet(isPresented: $showsNewer) { NewerPrd(prd: newer, desk: desk) }
      } else {
        RefusalLabel(reason: desk.errand.refusal)
      }
      HStack(spacing: 8) {
        Text(
          desk.isFilled
            ? "내용을 바꾸면 앞서 한 확정을 다시 받아요."
            : "규칙과 화면, 정한 것의 빈칸을 채우거나 줄을 빼요."
        )
        .font(.callout)
        .foregroundStyle(.secondary)
        Spacer()
        Button(action: cancel) {
          HStack(spacing: 6) {
            Text("취소")
            KeyHint(keys: "Esc")
          }
        }
        .buttonStyle(.plain)
        .keyboardShortcut(.cancelAction)
        Button { Task { await desk.save() } } label: {
          HStack(spacing: 6) {
            BusyLabel(title: "저장하기", isBusy: isBusy)
            Text("⌘↩").font(.caption).opacity(0.7).accessibilityHidden(true)
          }
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.capsule)
        .keyboardShortcut(.return)
        .disabled(!desk.isFilled || isBusy)
      }
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
    .glassEffect(in: .rect(cornerRadius: 18))
    .frame(maxWidth: 680)
    .padding(.horizontal, 24)
    .padding(.bottom, 16)
    .confirmationDialog("고치던 것을 버릴까요?", isPresented: $asksToDiscard) {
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
