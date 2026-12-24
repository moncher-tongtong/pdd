import PDDApi

typealias RuleCheck = Components.Schemas.RuleCheck

extension RuleCheck {
  var label: String {
    switch self {
    case .test: "테스트로 확인"
    case .screen: "화면으로 확인"
    }
  }

  var symbol: String {
    switch self {
    case .test: "checkmark.seal"
    case .screen: "eye"
    }
  }
}
