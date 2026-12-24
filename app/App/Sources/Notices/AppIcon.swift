import UserNotifications
#if os(macOS)
import AppKit
#endif

/// 화면 아래나 홈 화면에 보이는 앱 아이콘이에요.
@MainActor
enum AppIcon {
  static func badge(_ count: Int) async {
    #if os(macOS)
    NSApp.dockTile.badgeLabel = count > 0 ? count.formatted() : nil
    #else
    // 허락받지 않았으면 달지 못할 뿐이고, 허락은 설정에서 따로 알려요.
    try? await UNUserNotificationCenter.current().setBadgeCount(count)
    #endif
  }
}
