import SwiftUI

/// 알림을 켜고 꺼요. 시스템이 막고 있으면 어디서 푸는지 알려요.
struct NoticeSettings: View {
  @Environment(Notifier.self) private var notifier
  @Environment(\.openURL) private var openURL

  /// 시스템에 허락을 묻는 동안에도 켜진 것으로 보여 줘요. 시스템이 막고 있으면 꺼진 것이에요.
  private var isOn: Binding<Bool> {
    Binding { notifier.isOn || notifier.isWanted && notifier.permission == .asking } set: { isOn in
      if isOn {
        Task { await notifier.turnOn() }
      } else {
        notifier.turnOff()
      }
    }
  }

  var body: some View {
    SettingsCard {
      SettingsRow(
        title: "Mac 알림",
        guide: "AI가 답하거나 결정할 일이 올라오면 알려요. Dock 아이콘에는 내가 결정할 일의 수를 보여 줘요.",
      ) {
        Toggle("Mac 알림", isOn: isOn).toggleStyle(.switch).labelsHidden()
      }
      if notifier.isWanted, notifier.permission == .asking {
        SettingsRow(title: "허락을 기다리고 있어요", guide: "화면 오른쪽 위에 뜬 물음에서 허용을 눌러요.") {
          ProgressView().controlSize(.small)
        }
      }
      if notifier.isWanted, notifier.permission == .blocked {
        SettingsRow(
          title: "시스템이 PDD의 알림을 막고 있어요",
          guide: "시스템 설정의 알림에서 PDD를 고르고 ‘알림 허용’을 켜면 바로 알리기 시작해요.",
        ) {
          Button("시스템 설정 열기", action: openSystemSettings)
        }
      }
    }
  }

  private func openSystemSettings() {
    let pane = "x-apple.systempreferences:com.apple.Notifications-Settings.extension"
    if let url = URL(string: "\(pane)?id=\(Bundle.main.bundleIdentifier ?? "")") {
      openURL(url)
    }
  }
}
