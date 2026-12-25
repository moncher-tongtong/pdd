import PDDApi

extension Components.Schemas.Effort {
  var label: String {
    switch self {
    case .low: "얕게"
    case .medium: "보통"
    case .high: "깊게"
    case .xhigh: "더 깊게"
    case .max: "가장 깊게"
    }
  }
}
