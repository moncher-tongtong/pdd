import PDDApi
import SwiftUI

/// 사람을 더하고, 맡은 역할을 바꾸고, 계정을 만들 코드를 줘요.
struct PeopleSettings: View {
  typealias Account = Components.Schemas.AccountDto

  let team: Team
  let desk: TeamDesk
  let workspace: Workspace
  @State private var accounts: Feed<[Account]>

  init(team: Team, desk: TeamDesk, workspace: Workspace) {
    self.team = team
    self.desk = desk
    self.workspace = workspace
    let client = workspace.server.client
    _accounts = State(initialValue: Feed([.team]) {
      try await client.getAccounts().ok.body.json
    })
  }

  var body: some View {
    Text("역할을 누르면 맡거나 내려놓아요. 한 사람이 여러 역할을 맡을 수 있어요.")
      .foregroundStyle(.secondary)
    RefusalLabel(reason: accounts.problem)
    SettingsCard {
      ForEach(team.members, id: \.id) { member in
        MemberRow(
          member: member,
          account: accounts.value?.first { $0.member == member.id },
          team: team,
          desk: desk,
          server: workspace.server.url,
        )
      }
      NewMemberRow(desk: desk)
    }
    .task { await accounts.follow(workspace.live) }
  }
}
