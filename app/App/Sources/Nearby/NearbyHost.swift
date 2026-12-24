import Observation
import SwiftUI

/// 앱이 띄운 서버예요. 같은 네트워크의 기기에도 열 수 있어요. `LocalServer`는 Mac에만 있어서 화면은 이것만 알아요.
@MainActor
protocol NearbyHost: AnyObject, Observable {
  var isOpenNearby: Bool { get }
  /// 바꾼 대로 서버를 다시 띄우고 있어요.
  var isRestarting: Bool { get }
  /// 사용자가 로컬 네트워크를 막아서 다른 기기의 목록에 보이지 않아요.
  var isHiddenNearby: Bool { get }
  /// 다른 기기에서 붙을 주소예요. 네트워크가 바뀌어도 그대로인 것이 맨 앞이에요.
  var nearbyAddresses: [String] { get }

  /// 서버를 다시 띄워서, 에이전트가 하던 일은 멈춰요.
  func open(nearby: Bool)
}

extension EnvironmentValues {
  /// 이 창이 붙은 서버를 앱이 띄웠을 때만 있어요.
  @Entry var nearbyHost: any NearbyHost?
}
