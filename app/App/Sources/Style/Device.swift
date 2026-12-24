import SwiftUI

/// 이 기기에서 할 수 있는 것이에요. 화면은 OS를 묻지 않고 이것을 물어요.
@MainActor
enum Device {
  #if os(macOS)
  static let name = "Mac"
  /// 누르는 자리의 가장 작은 크기예요. 마우스는 정확해서 정하지 않아요.
  static let hitSize: CGFloat? = nil
  /// 가리키면 나오는 설명을 볼 수 있어요.
  static let showsHelp = true
  /// 앱의 저장소 폴더를 이어서 그 프로젝트의 일을 할 수 있어요.
  nonisolated static let opensFolders = true
  #else
  static let name = UIDevice.current.model
  static let hitSize: CGFloat? = 44
  static let showsHelp = false
  nonisolated static let opensFolders = false
  #endif
}
