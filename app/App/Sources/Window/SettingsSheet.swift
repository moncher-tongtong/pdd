import PDDApi
import SwiftUI

/// 탭 배치에서 시트로 여는 설정이에요. 메뉴 막대도 사이드바도 없어서 보던 프로젝트를 여기서 바꿔요.
struct SettingsSheet: View {
  let session: Session
  let workspace: Workspace
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SpotStack(tab: .settings, session: session, workspace: workspace) {
      ToolbarItem(placement: .leading) {
        ProjectMenu(name: session.visit?.project ?? "").fixedSize()
      }
      ToolbarItem {
        Button("닫기", systemImage: "xmark") { dismiss() }
      }
    }
    .touchDefaults()
  }
}
