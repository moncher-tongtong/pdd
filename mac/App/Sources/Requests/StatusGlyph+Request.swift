import PDDApi
import SwiftUI

extension StatusGlyph {
  init(_ phase: Components.Schemas.RequestPhase) {
    switch phase {
    case .drafting: self.init(form: .dashed, color: .secondary, label: phase.label)
    case .deciding: self.init(form: .pie(0), color: Theme.waiting, label: phase.label)
    case .ready: self.init(form: .pie(0), color: Theme.accent, label: phase.label)
    case .queued: self.init(form: .pie(0.1), color: Theme.accent, label: phase.label)
    case .building: self.init(form: .pie(0.4), color: Theme.accent, label: phase.label)
    case .checking: self.init(form: .pie(0.7), color: Theme.accent, label: phase.label)
    case .asking: self.init(form: .mark("questionmark"), color: Theme.waiting, label: phase.label)
    case .built: self.init(form: .pie(0.9), color: Theme.passed, label: phase.label)
    case .merging: self.init(form: .pie(0.95), color: Theme.passed, label: phase.label)
    case .merged: self.init(form: .mark("checkmark"), color: Theme.passed, label: phase.label)
    case .canceling: self.init(form: .mark("xmark"), color: .secondary, label: phase.label)
    case .stopped: self.init(
        form: .mark("exclamationmark"),
        color: Theme.returned,
        label: phase.label,
      )
    }
  }
}
