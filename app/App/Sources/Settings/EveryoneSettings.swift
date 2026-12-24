import PDDServerApi
import SwiftUI

/// 조직의 모든 사람과, 저마다 들어간 워크스페이스와 프로젝트예요.
struct EveryoneSettings: View {
  let organization: Organization
  @Bindable var desk: OrganizationDesk

  var body: some View {
    Text(
      "조직의 관리자는 모든 워크스페이스의 관리자가 돼요. 프로젝트에만 초대한 손님까지 모두 있어요. 새 사람은 워크스페이스의 ‘구성원’이나 프로젝트의 ‘사람’에서 더해요."
    )
    .foregroundStyle(.secondary)
    .sheet(item: $desk.invitation) { InviteSheet(invitation: $0) }
    SettingsCard {
      ForEach(organization.people, id: \.id) { person in
        OrganizationPersonRow(person: person, isMe: person.id == organization.me, desk: desk)
      }
    }
  }
}
