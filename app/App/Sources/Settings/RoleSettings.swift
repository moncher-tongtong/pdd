import PDDApi
import SwiftUI

/// 역할을 더하고, 이름을 바꾸고, 지워요.
struct RoleSettings: View {
  let team: Team
  let desk: TeamDesk

  var body: some View {
    Text("평소에 부르는 이름으로 만들어요. 지우면 맡은 사람에게서도 빠져요.").foregroundStyle(.secondary)
    SettingsCard {
      ForEach(team.roles, id: \.id) { role in
        RoleRow(
          role: role,
          holders: team.members.filter { $0.roles.contains(role.id) }.map(\.name),
          desk: desk,
        )
      }
      NewRoleRow(desk: desk)
    }
    .disabled(team.locked != nil)
  }
}
