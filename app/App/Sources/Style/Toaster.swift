import Observation

/// 방금 한 일이나 방금 달라진 것을 잠깐 알려요.
@MainActor
@Observable
final class Toaster {
  struct Toast: Identifiable {
    let id: Int
    let title: String
    let detail: String
    /// 한 일이 아니라, 하던 것을 못 하게 됐다고 알리는 것이에요.
    var isWarning = false
    /// 알린 것을 볼 수 있는 자리예요.
    var spot: Spot?
  }

  private(set) var toast: Toast?
  @ObservationIgnored private var count = 0

  func show(_ title: String, detail: String = "", at spot: Spot? = nil) {
    count += 1
    toast = Toast(id: count, title: title, detail: detail, spot: spot)
  }

  func warn(_ title: String, detail: String) {
    count += 1
    toast = Toast(id: count, title: title, detail: detail, isWarning: true)
  }

  func dismiss() {
    toast = nil
  }
}
