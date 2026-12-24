import SwiftUI

/// 프로젝트의 줄을 오른쪽 클릭하면 뜨는 메뉴에서 그 프로젝트의 알림을 꺼요.
struct MuteMenu: View {
  let mute: MuteDesk
  let toaster: Toaster

  var body: some View {
    Section(MuteDesk.guide) {
      Toggle(MuteDesk.title, isOn: Binding { mute.isMuted } set: { isMuted in
        Task {
          await mute.set(isMuted)
          if let refusal = mute.errand.refusal {
            toaster.warn("알림을 바꾸지 못했어요", detail: refusal)
          }
        }
      })
    }
  }
}
