import PDDApi
import SwiftUI

/// 만들고 합치는 데서 지금 누를 수 있는 버튼 하나예요. 다음으로 나아가는 일만 강조해요.
struct BuildButton: View {
  let phase: Components.Schemas.RequestPhase
  let action: BuildDesk.Action?
  let desk: BuildDesk

  var body: some View {
    switch action {
    case .build:
      Button { Task { await desk.start() } } label: {
        BusyLabel(
          title: phase == .stopped ? "이어서 만들기" : "만들기",
          isBusy: desk.errand.running == .build,
        )
      }
      .buttonStyle(.borderedProminent)
      .keyboardShortcut("b")
      .help("AI가 PRD대로 만들어요", keys: "⌘B")

    case .merge:
      Button("main에 합치기") { desk.isConfirming = true }
        .buttonStyle(.borderedProminent)
        .disabled(desk.build.value == nil)
        .keyboardShortcut("m", modifiers: [.shift, .command])
        .help("만든 것을 앱의 main에 합쳐요", keys: "⇧⌘M")

    case .cancel:
      Button { Task { await desk.cancel() } } label: {
        BusyLabel(
          title: phase == .merging ? "합치기 취소" : "구현 취소",
          isBusy: desk.errand.running == .cancel,
        )
      }
      .keyboardShortcut(".")
      .help("하던 것은 남아서 이어서 할 수 있어요", keys: "⌘.")

    default:
      if desk.build.value?.isCanceling == true {
        Button("취소하는 중") {}.disabled(true)
      }
    }
  }
}
