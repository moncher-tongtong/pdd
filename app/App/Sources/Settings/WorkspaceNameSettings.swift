import PDDServerApi
import SwiftUI

/// 워크스페이스의 이름을 정해요.
struct WorkspaceNameSettings: View {
  let workspace: Workspace
  let desk: WorkspaceDesk

  var body: some View {
    Text("워크스페이스는 여러 프로젝트를 함께 쓰는 사람들의 자리예요. 이름은 손님에게도 보여요.")
      .foregroundStyle(.secondary)
    SettingsCard {
      SavedNameRow(
        name: workspace.name ?? "",
        prompt: workspace.title,
        isSaving: desk.errands.isRunning(.name),
        refusal: desk.errands.refusals[.name],
      ) { await desk.rename(to: $0) }
    }
    .disabled(workspace.locked != nil)
  }
}
