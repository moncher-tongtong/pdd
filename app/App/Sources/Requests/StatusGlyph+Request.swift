import PDDApi
import SwiftUI

extension StatusGlyph {
  init(_ phase: Components.Schemas.RequestPhase, label: String) {
    switch phase {
    case .drafting: self.init(form: .dashed, color: .secondary, label: label)
    case .deciding: self.init(form: .pie(0), color: Theme.waiting, label: label)
    case .ready: self.init(form: .pie(0), color: Theme.accent, label: label)
    case .queued: self.init(form: .pie(0.1), color: Theme.accent, label: label)
    case .building: self.init(form: .pie(0.4), color: Theme.accent, label: label)
    case .checking: self.init(form: .pie(0.7), color: Theme.accent, label: label)
    case .asking: self.init(form: .mark("questionmark"), color: Theme.waiting, label: label)
    case .built: self.init(form: .pie(0.9), color: Theme.passed, label: label)
    case .merging: self.init(form: .pie(0.95), color: Theme.passed, label: label)
    case .merged: self.init(form: .mark("checkmark"), color: Theme.passed, label: label)
    case .canceling: self.init(form: .mark("xmark"), color: .secondary, label: label)
    case .stopped: self.init(
        form: .mark("exclamationmark"),
        color: Theme.returned,
        label: label,
      )
    }
  }
}
