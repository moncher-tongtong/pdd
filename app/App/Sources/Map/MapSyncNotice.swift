import PDDServerApi
import SwiftUI

/// 기능 맵을 보낼 CI를 연결하지 않았으면 맵을 보는 화면 위에서 알려요.
struct MapSyncNotice: View {
  let project: Components.Schemas.ProjectDto?
  let window: WindowDesk

  var body: some View {
    if let sync = project?.mapSync.value1, let problem = sync.problem {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        Image(systemName: "exclamationmark.triangle")
          .foregroundStyle(Theme.returned)
          .accessibilityHidden(true)
        Text(problem).fixedSize(horizontal: false, vertical: true)
        if sync.workflow != nil {
          Spacer(minLength: 0)
          Button("설정 열기") { window.open(SettingsSection.project.id, on: .settings) }
        }
      }
      .font(.callout)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
    }
  }
}
