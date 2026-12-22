public enum FeatureProduct: String {
  case welcome

  var line: ProductLine {
    switch self {
    case .welcome: .start
    }
  }
}
