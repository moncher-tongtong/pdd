import PDDApi
import SwiftUI

/// 역할을 더하고, 이름을 바꾸고, 지워요.
struct RoleSettings: View {
  let team: Team
  let desk: TeamDesk

  var body: some View {
    Text(
      "평소에 부르는 이름으로 만들어 주세요. 지우면 맡은 사람의 역할도 해제돼요. CEO, CTO, CFO는 조직의 ‘모든 사람’에서 정하고, 조직의 모든 프로젝트에서 같은 사람이 맡아요."
    )
    .foregroundStyle(.secondary)
    SettingsCard {
      ForEach(team.roles, id: \.id) { role in
        RoleRow(role: role, desk: desk)
      }
      NewRoleRow(desk: desk)
    }
    .disabled(team.locked != nil)
  }
}
