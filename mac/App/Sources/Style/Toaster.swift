import Observation

/// 방금 한 일을 잠깐 알려요.
@MainActor
@Observable
final class Toaster {
  struct Toast: Identifiable {
    let id: Int
    let title: String
    let detail: String
    /// 알린 것을 볼 수 있는 자리예요.
    let spot: Spot?
  }

  private(set) var toast: Toast?
  @ObservationIgnored private var count = 0

  func show(_ title: String, detail: String = "", at spot: Spot? = nil) {
    count += 1
    toast = Toast(id: count, title: title, detail: detail, spot: spot)
  }

  func dismiss() {
    toast = nil
  }
}
