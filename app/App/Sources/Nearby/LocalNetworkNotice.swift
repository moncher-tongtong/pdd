import SwiftUI
#if !os(macOS)
import UIKit
#endif

/// 사용자가 로컬 네트워크를 막았을 때 어디서 푸는지 알려요.
struct LocalNetworkNotice: View {
  #if os(macOS)
  private static let place = "설정의 ‘개인정보 보호 및 보안’에서 ‘로컬 네트워크’를 골라 PDD를 켜요."
  private static let settings: URL? = .init(
    string: "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension"
  )
  #else
  private static let place = "설정에서 PDD의 ‘로컬 네트워크’를 켜요."
  private static let settings: URL? = .init(string: UIApplication.openSettingsURLString)
  #endif

  /// 막혀서 하지 못하는 일이에요.
  let title: String
  @Environment(\.openURL) private var openURL

  var body: some View {
    SettingsRow(
      title: title,
      guide: "PDD가 로컬 네트워크를 쓰지 못하게 막혀 있어요. \(Self.place)",
    ) {
      Button("설정 열기") {
        if let settings = Self.settings {
          openURL(settings)
        }
      }
    }
  }
}
