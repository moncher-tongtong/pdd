import PDDApi
import SwiftUI

/// 만들기를 마치거나 멈춘 까닭과, 만든 것이 있는 자리예요.
struct BuildOutcome: View {
  let build: RequestBuild
  let window: WindowDesk
  /// 바로 위에 이미 보여 준 말이에요. 같은 까닭을 되풀이하지 않아요.
  var above: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let reason = build.problem ?? build.held, reason != above {
        ReasonText(text: reason)
      }
      if build.state.value1 == .asking {
        Button("결정할 일 보기") { window.go(to: .decisions) }
      }
      if let branch = build.branch {
        BranchButton(name: branch, toaster: window.toaster)
      }
      if let pull = build.pull {
        PullLink(address: pull)
      }
    }
  }
}
