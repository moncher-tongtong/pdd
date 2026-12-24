import PDDApi
import SwiftUI

/// 사람을 더하고, 맡은 역할을 바꾸고, 이 프로젝트에 들어올 코드를 줘요.
struct PeopleSettings: View {
  typealias Account = Components.Schemas.AccountDto

  let team: Team
  let desk: TeamDesk
  let project: ProjectDesk
  let server: URL
  @State private var accounts: Feed<[Account]>

  init(team: Team, desk: TeamDesk, project: ProjectDesk, server: URL) {
    self.team = team
    self.desk = desk
    self.project = project
    self.server = server
    let client = project.client
    _accounts = State(initialValue: Feed([.team]) {
      try await client.getAccounts().ok.body.json
    })
  }

  var body: some View {
    Text("역할을 누르면 맡거나 내려놓아요. 한 사람이 여러 역할을 맡을 수 있어요. 이름과 이메일은 본인이 ‘내 계정’에서 바꿔요.")
      .foregroundStyle(.secondary)
    RefusalLabel(reason: accounts.problem)
    SettingsCard {
      ForEach(team.members, id: \.id) { member in
        MemberRow(
          member: member,
          account: accounts.value?.first { $0.member == member.id },
          team: team,
          desk: desk,
          server: server,
        )
      }
      NewMemberRow(desk: desk)
    }
    .task { await accounts.follow(project.live) }
  }
}
