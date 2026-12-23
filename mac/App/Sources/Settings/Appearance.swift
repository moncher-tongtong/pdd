import AppKit

/// 앱의 밝기예요. 고르지 않으면 시스템 설정을 따라요.
enum Appearance: String, CaseIterable {
  case system
  case light
  case dark

  static let key = "appearance"

  static var saved: Self {
    UserDefaults.standard.string(forKey: key).flatMap(Self.init) ?? .system
  }

  var label: String {
    switch self {
    case .system: "시스템 설정 따르기"
    case .light: "밝게"
    case .dark: "어둡게"
    }
  }

  /// 앱의 모든 창과 메뉴에 바로 적용해요.
  @MainActor
  func apply() {
    NSApp.appearance =
      switch self {
      case .system: nil
      case .light: NSAppearance(named: .aqua)
      case .dark: NSAppearance(named: .darkAqua)
      }
  }
}
