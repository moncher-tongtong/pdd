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
      .help("AI가 PRD대로 구현해요", keys: "⌘B")

    case .merge:
      Button("main에 합치기") { desk.isConfirming = true }
        .buttonStyle(.touch(.prominent))
        .keyboardShortcut("m", modifiers: [.shift, .command])
        .help("구현한 코드를 앱의 main에 합쳐요", keys: "⇧⌘M")

    case .cancel:
      Button { Task { await desk.cancel() } } label: {
        BusyLabel(title: request.cancelTitle, isBusy: desk.errand.running == .cancel)
      }
      .keyboardShortcut(".")
      .help("지금까지 구현한 코드는 남아서 나중에 계속할 수 있어요", keys: "⌘.")

    case .release:
      Button { Task { await desk.press() } } label: {
        BusyLabel(title: "배포", isBusy: desk.errand.running == .release)
      }
      .buttonStyle(.touch(.prominent))
      .help(
        "App Store 심사에 제출해요. 이미 심사 중인 버전이 있으면 그 심사가 끝난 뒤에 다른 기능과 모아서 제출해요. 서버만 바뀌었으면 심사 없이 바로 배포해요"
      )

    case .withdraw:
      Button { Task { await desk.withdraw() } } label: {
        BusyLabel(title: "배포 대기 취소", isBusy: desk.errand.running == .withdraw)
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
