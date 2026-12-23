import Foundation
import PDDApi

/// 사람이 적고 있는 PRD의 칸이에요.
struct PrdDraft: Equatable {
  /// 더하고 뺄 수 있는 줄 하나예요.
  struct Row<Value: Equatable>: Identifiable, Equatable {
    let id: UUID = .init()
    var value: Value
  }

  struct Screen: Equatable {
    var label = ""
    var place = ""
    var states: [Row<String>] = []
  }

  var can: String
  var hypothesis: String
  var rules: [Row<Components.Schemas.EditedRuleDto>]
  var screens: [Row<Screen>]
  var excluded: [Row<String>]
  var events: [Row<String>]
  var uncounted: String
  var decided: [Row<Components.Schemas.PrdDecisionDto>]
  var open: [Row<String>]
}

extension PrdDraft {
  init(_ prd: Prd) {
    can = prd.can ?? ""
    hypothesis = prd.hypothesis ?? ""
    rules = prd.rules.map {
      Row(value: .init(id: $0.id, text: $0.text, check: .init(value1: $0.check.value1)))
    }
    screens = prd.screens.map {
      Row(value: Screen(label: $0.label, place: $0.place, states: $0.states.map(Row.init)))
    }
    excluded = prd.excluded.map(Row.init)
    events = prd.events.map(Row.init)
    uncounted = prd.uncounted ?? ""
    decided = prd.decided.map(Row.init)
    open = prd.open.map(Row.init)
  }

  /// 줄을 더해 놓고 꼭 적어야 하는 칸을 비워 두지 않았는지예요.
  var isFilled: Bool {
    rules.allSatisfy { !$0.value.text.isBlank }
      && screens.allSatisfy { !$0.value.label.isBlank && !$0.value.place.isBlank }
      && decided.allSatisfy { !$0.value.question.isBlank && !$0.value.answer.isBlank }
  }

  func form(version: Double) -> Components.Schemas.PrdEditDto {
    .init(
      can: can,
      hypothesis: hypothesis,
      screens: screens.map(\.value).map {
        .init(label: $0.label, place: $0.place, states: $0.states.map(\.value))
      },
      excluded: excluded.map(\.value),
      events: events.map(\.value),
      uncounted: uncounted,
      decided: decided.map(\.value),
      open: open.map(\.value),
      version: version,
      rules: rules.map(\.value),
    )
  }
}
