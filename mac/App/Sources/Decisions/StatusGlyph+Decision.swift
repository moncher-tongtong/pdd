import PDDApi
import SwiftUI

extension StatusGlyph {
  /// 기다리는 결정은 모인 만큼 차올라요.
  init(_ decision: Decision) {
    switch decision.state {
    case .waiting:
      self.init(form: .pie(decision.progress), color: Theme.waiting, label: "기다림")
    case .approved:
      self.init(form: .mark("checkmark"), color: Theme.accent, label: "확정함")
    case .returned:
      self.init(form: .mark("arrow.uturn.backward"), color: Theme.returned, label: "돌려보냄")
    case .withdrawn:
      self.init(form: .mark("xmark"), color: .secondary, label: "거둠")
    }
  }
}
