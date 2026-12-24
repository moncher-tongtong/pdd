import SwiftUI

/// 이 프로젝트에서 온 알림을 나에게만 꺼요. 프로젝트를 고칠 수 없는 사람도 바꿔요.
struct MuteSettings: View {
  let mute: MuteDesk

  var body: some View {
    SettingsCard {
      VStack(alignment: .leading, spacing: 0) {
        SettingsRow(title: MuteDesk.title, guide: MuteDesk.guide) {
          SavingMark(isSaving: mute.errand.running != nil)
          Toggle(MuteDesk.title, isOn: Binding { mute.isMuted } set: { isMuted in
            Task { await mute.set(isMuted) }
          })
          .toggleStyle(.switch)
          .labelsHidden()
        }
        RefusalLabel(reason: mute.errand.refusal)
          .padding(.horizontal, 16)
          .padding(.bottom, 12)
      }
    }
  }
}
