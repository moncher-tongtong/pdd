import PDDApi

extension Decision.State {
  var label: String {
    switch self {
    case .waiting: "기다림"
    case .approved: "확정함"
    case .returned: "돌려보냄"
    case .withdrawn: "거둠"
    }
  }
}
