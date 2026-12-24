import PDDApi
import SwiftUI

/// 만들고 합쳐서 배포하는 데서 지금 누를 수 있는 버튼 하나예요. 다음으로 나아가는 일만 강조해요.
struct BuildButton: View {
  let request: Request
  let action: BuildDesk.Action?
  let desk: BuildDesk

  var body: some View {
    switch action {
    case .build:
      Button { Task { await desk.start() } } label: {
        BusyLabel(title: request.buildTitle, isBusy: desk.errand.running == .build)
      }
      .buttonStyle(.touch(.prominent))
      .keyboardShortcut("b")
      .help("AI가 PRD대로 만들어요", keys: "⌘B")

    case .merge:
      Button("main에 합치기") { desk.isConfirming = true }
        .buttonStyle(.touch(.prominent))
        .keyboardShortcut("m", modifiers: [.shift, .command])
        .help("만든 것을 앱의 main에 합쳐요", keys: "⇧⌘M")

    case .cancel:
      Button { Task { await desk.cancel() } } label: {
        BusyLabel(title: request.cancelTitle, isBusy: desk.errand.running == .cancel)
      }
      .keyboardShortcut(".")
      .help("하던 것은 남아서 이어서 할 수 있어요", keys: "⌘.")

    case .release:
      Button { Task { await desk.press() } } label: {
        BusyLabel(title: "배포", isBusy: desk.errand.running == .release)
      }
      .buttonStyle(.touch(.prominent))
      .help("App Store 심사에 내요. 심사 중인 버전이 있으면 끝난 뒤에 모아서 내요")

    case .withdraw:
      Button { Task { await desk.withdraw() } } label: {
        BusyLabel(title: "배포에서 빼기", isBusy: desk.errand.running == .withdraw)
      }

    default:
      if request.phase.value1 == .canceling {
        Button {} label: {
          HStack(spacing: 6) {
            ProgressView().controlSize(.mini)
            Text(request.phaseLabel)
          }
        }
        .disabled(true)
      }
    }
  }
}
