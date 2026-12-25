import SwiftUI

/// 시스템이 알림을 보여 주고 막는 곳이에요. OS마다 자리와 부르는 말이 달라요.
enum SystemNotices {
  #if os(macOS)
  static let guide = "창을 모두 닫아도 AI가 답하거나 결정할 일이 생기면 알려요. Dock 아이콘에는 내가 결정할 일의 수를 보여 줘요."
  static let askingGuide = "화면 오른쪽 위에 뜬 알림 요청에서 ‘허용’을 눌러 주세요."
  static let blockedGuide = "시스템 설정의 알림에서 Nod를 고르고 ‘알림 허용’을 켜면 바로 알리기 시작해요."
  static let settings: URL? = .init(
    string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension?id=\(Bundle.main.bundleIdentifier ?? "")"
  )
  #else
  static let guide = "앱을 켜 둔 동안 AI가 답하거나 결정할 일이 생기면 알려요. 앱 아이콘에는 내가 결정할 일의 수를 보여 줘요."
  static let askingGuide = "화면에 뜬 알림 요청에서 ‘허용’을 눌러 주세요."
  static let blockedGuide = "설정의 Nod 알림에서 ‘알림 허용’을 켜면 바로 알리기 시작해요."
  static let settings: URL? = .init(string: UIApplication.openNotificationSettingsURLString)
  #endif
}
