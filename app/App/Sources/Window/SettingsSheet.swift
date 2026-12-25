import PDDServerApi
import SwiftUI

/// 탭 배치에서 시트로 여는 설정이에요.
struct SettingsSheet: View {
  let session: Session
  let window: WindowDesk
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SpotStack(tab: .settings, session: session, window: window) {
      ToolbarItem(placement: .leading) {
        // 프로젝트를 고르는 버튼이 없는 사람도 초대 코드를 넣고 다른 워크스페이스로 갈 수 있어야 해요.
        if !window.workspace.showsProjects {
          Button("워크스페이스 전환", systemImage: "arrow.left.arrow.right") {
            window.showsSettingsSheet = false
            window.placeSheet = .places
          }
        }
      }
      ToolbarItem {
        Button("닫기", systemImage: "xmark") { dismiss() }
      }
    }
    .touchDefaults()
  }
}
