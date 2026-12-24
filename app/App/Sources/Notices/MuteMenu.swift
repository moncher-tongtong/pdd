import SwiftUI

/// 프로젝트의 줄을 오른쪽 클릭하면 뜨는 메뉴에서 그 프로젝트의 알림을 꺼요.
struct MuteMenu: View {
  let project: String
  let window: WindowDesk

  var body: some View {
    let mute = window.project(project).mute
    Section(MuteDesk.guide) {
      Toggle(MuteDesk.title, isOn: Binding { mute.isMuted } set: { isMuted in
        Task { await window.mute(project, isMuted) }
      })
    }
  }
}
