import SwiftUI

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
    case .system: "시스템 설정과 같게"
    case .light: "라이트"
    case .dark: "다크"
    }
  }

  /// 앱의 모든 창과 메뉴에 바로 적용해요.
  @MainActor
  func apply() {
    #if os(macOS)
    NSApp.appearance =
      switch self {
      case .system: nil
      case .light: NSAppearance(named: .aqua)
      case .dark: NSAppearance(named: .darkAqua)
      }
    #else
    let style: UIUserInterfaceStyle =
      switch self {
      case .system: .unspecified
      case .light: .light
      case .dark: .dark
      }
    // `preferredColorScheme`은 떠 있는 시트를 바꾸지 못해요.
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      scene.traitOverrides.userInterfaceStyle = style
    }
    #endif
  }
}
