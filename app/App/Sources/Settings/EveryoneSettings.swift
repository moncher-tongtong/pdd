import PDDServerApi
import SwiftUI

/// 조직의 모든 사람과, 저마다 들어간 워크스페이스와 프로젝트예요.
struct EveryoneSettings: View {
  let organization: Organization
  @Bindable var desk: OrganizationDesk

  var body: some View {
    Text(
      "조직의 관리자는 모든 워크스페이스의 관리자가 돼요. CEO, CTO, CFO를 맡은 사람은 모든 프로젝트에 들어가서 그 역할의 결정을 맡아요. 이 목록에는 프로젝트에만 초대한 게스트까지 모두 보여요. 새 사람은 워크스페이스의 ‘구성원’이나 프로젝트의 ‘사람’에서 추가해요."
    )
    .foregroundStyle(.secondary)
    .sheet(item: $desk.invitation) { InviteSheet(invitation: $0) }
    SettingsCard {
      ForEach(organization.people, id: \.id) { person in
        OrganizationPersonRow(
          person: person,
          roles: organization.roles,
          isMe: person.id == organization.me,
          desk: desk,
        )
      }
    }
  }
}
