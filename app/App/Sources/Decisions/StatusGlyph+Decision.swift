import SwiftUI

extension StatusGlyph {
  /// 기다리는 결정은 모인 만큼 차올라요.
  init(_ decision: Decision) {
    switch decision.state {
    case .waiting:
      self.init(form: .pie(decision.progress ?? 0), color: Theme.waiting, label: "결정 대기")

    case .approved:
      self.init(
        form: .mark("checkmark"),
        color: Theme.accent,
        label: decision.kind.approvedState,
      )

    case .returned:
      self.init(
        form: .mark("arrow.uturn.backward"),
        color: Theme.returned,
        label: decision.kind == .ask ? "대화에서 정하기로 함" : "수정 요청함",
      )

    case .withdrawn:
      self.init(form: .mark("xmark"), color: .secondary, label: "취소됨")
    }
  }
}
