import PDDApi
import SwiftUI

/// 바로 배포하거나 기다리는 것에서 뺄 수 있는 기능이에요.
struct ReleaseRow: View {
  let label: String
  let action: RequestAction
  /// 누를 수 없는 까닭이에요.
  let blocked: String?
  var showsBlocked = true
  let desk: BuildDesk
  let open: () -> Void

  private var title: String {
    action == .release ? "배포" : "대기 취소"
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      ReleaseLine(label: label, open: open) {
        Button { Task { await send() } } label: {
          BusyLabel(title: title, isBusy: desk.errand.running == action)
        }
        .disabled(blocked != nil || desk.errand.running != nil)
        .accessibilityLabel("\(label) \(title)")
      }
      Group {
        if showsBlocked, let blocked {
          Text(blocked).foregroundStyle(.secondary)
        }
        RefusalLabel(reason: desk.errand.refusal(of: action))
      }
      .font(.callout)
      .padding(.horizontal, 16)
      .padding(.bottom, 10)
    }
  }

  private func send() async {
    if action == .release {
      await desk.press()
    } else {
      await desk.withdraw()
    }
  }
}
