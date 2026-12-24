import SwiftUI

/// 앱이 쓰는 색이에요. 바탕은 채도가 거의 없는 회색이고, 색은 상태와 지금 할 일에만 써요.
enum Theme {
  /// 내용이 놓이는 바탕이에요.
  static let surface = dynamic(light: 0xFFFFFF, dark: 0x181819)
  /// 바탕 위에 한 겹 올라온 칸이에요.
  static let raised = dynamic(light: 0xF6F6F7, dark: 0x202022)
  /// 흐리게 적는 글이에요. 시스템의 색은 밝은 바탕에서 대비가 4.5에 못 미쳐요.
  static let secondary = dynamic(light: 0x6B6B70, dark: 0xA8A8AB)
  static let accent = dynamic(light: 0x0B68CB, dark: 0x4C9BF0)
  /// 흰 글자를 올리는 버튼의 바탕이에요. 어두운 화면의 강조색은 너무 밝아서 흰 글자가 읽히지 않아요.
  static let fill = dynamic(light: 0x0B68CB, dark: 0x2B75CF)
  static let waiting = dynamic(light: 0x9E6400, dark: 0xE5A93B)
  static let returned = dynamic(light: 0xBC4B2A, dark: 0xE8805F)
  static let passed = dynamic(light: 0x2A7E50, dark: 0x4CB782)
  /// 노드의 테두리와 선이에요. 맵에서는 모양을 알아봐야 해서 다른 구분선보다 진해요.
  static let edge = Color.primary.opacity(0.16)
  static let wire = Color.primary.opacity(0.4)
  static let hairline = Color.primary.opacity(0.08)
  static let hovered = Color.primary.opacity(0.05)
  static let selected = Color.primary.opacity(0.09)

  private static func dynamic(light: Int, dark: Int) -> Color {
    #if os(macOS)
    Color(nsColor: NSColor(name: nil) { appearance in
      let isDark = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
      return NSColor(Color(hex: isDark ? dark : light))
    })
    #else
    Color(uiColor: UIColor { UIColor(Color(hex: $0.userInterfaceStyle == .dark ? dark : light)) })
    #endif
  }
}

extension Color {
  fileprivate init(hex: Int) {
    self.init(
      .sRGB,
      red: Double(hex >> 16 & 0xFF) / 255,
      green: Double(hex >> 8 & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255,
    )
  }
}
