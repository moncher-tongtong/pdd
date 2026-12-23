import PDDApi
import SwiftUI

extension StatusGlyph {
  init(_ stage: Components.Schemas.IdeaStage) {
    switch stage {
    case .gathering: self.init(form: .dashed, color: .secondary, label: stage.label)
    case .drafting: self.init(form: .pie(0.3), color: Theme.accent, label: stage.label)
    case .deciding: self.init(form: .pie(0.6), color: Theme.waiting, label: stage.label)
    case .settled: self.init(form: .mark("checkmark"), color: Theme.passed, label: stage.label)
    }
  }
}
