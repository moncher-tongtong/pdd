import Observation

/// 판을 얼마나 키웠는지예요.
@MainActor
@Observable
final class BoardZoom {
  var scale = 1.0
}
