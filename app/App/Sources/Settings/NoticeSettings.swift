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
        title: "\(Device.name) 알림",
        guide: SystemNotices.guide,
      ) {
        Toggle("\(Device.name) 알림", isOn: isOn).toggleStyle(.switch).labelsHidden()
      }
      if notifier.isWanted, notifier.permission == .asking {
        SettingsRow(title: "허락을 기다리고 있어요", guide: SystemNotices.askingGuide) {
          ProgressView().controlSize(.small)
        }
      }
      if notifier.isWanted, notifier.permission == .blocked {
        SettingsRow(
          title: "시스템이 Nod의 알림을 막고 있어요",
          guide: SystemNotices.blockedGuide,
        ) {
          Button("시스템 설정 열기", action: openSystemSettings)
        }
      }
    }
  }

  private func openSystemSettings() {
    if let url = SystemNotices.settings {
      openURL(url)
    }
  }
}
