import PDDServerApi
import SwiftUI

/// 앱 저장소의 CI가 기능 맵을 보내는지 보여 주고, 연결할 워크플로를 복사하게 해요.
struct MapSyncSettings: View {
  let sync: Components.Schemas.ProjectDto.MapSyncPayload

  private var status: String {
    guard let syncedAt = sync.value1.syncedAt else { return sync.value1.problem ?? "" }
    let time = Date(timeIntervalSince1970: syncedAt)
      .formatted(.dateTime.month().day().hour().minute())
    return "마지막 업데이트 \(time)"
  }

  var body: some View {
    let workflow = sync.value1.workflow?.value1
    SettingsCard {
      SettingsRow(
        title: "기능 맵 CI",
        guide: [status, workflow.map { "워크플로를 둘 위치: \($0.path)" }]
          .compactMap(\.self).joined(separator: "\n"),
      ) {
        if let workflow {
          CopyButton(text: workflow.text).accessibilityLabel("워크플로 복사")
        }
      }
    }
  }
}
