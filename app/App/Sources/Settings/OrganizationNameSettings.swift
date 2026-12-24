import PDDServerApi
import SwiftUI

/// 조직의 이름을 정해요.
struct OrganizationNameSettings: View {
  let organization: Organization
  let desk: OrganizationDesk

  var body: some View {
    Text("조직은 이 서버의 워크스페이스를 모두 묶어 부르는 이름이에요. 손님에게도 보여요.")
      .foregroundStyle(.secondary)
    SettingsCard {
      SavedNameRow(
        name: organization.name ?? "",
        isSaving: desk.errands.isRunning(.name),
        refusal: desk.errands.refusals[.name],
      ) { await desk.rename(to: $0) }
    }
  }
}
