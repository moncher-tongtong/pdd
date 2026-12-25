import PDDApi
import SwiftUI

/// 사람을 더하고, 맡은 것을 바꾸고, 이 프로젝트에 들어올 코드를 줘요.
struct PeopleSettings: View {
  let team: Team
  @Bindable var desk: TeamDesk
  let project: ProjectDesk
  let session: Session

  var body: some View {
    SettingsHead(
      guide: "역할을 눌러 맡기거나 해제해요. 한 사람이 여러 역할을 맡을 수 있어요. CEO, CTO, CFO는 조직의 ‘모든 사람’에서 정해요. 이름은 본인이 ‘내 계정’에서 바꿔요.",
      verb: "사람 추가하기…",
    ) { desk.sheet = .adding }
      .disabled(team.locked != nil)
      .task { await desk.people.follow(project.live) }
      .sheet(item: $desk.sheet) { sheet in
        switch sheet {
        case .adding: NewMemberForm(roles: team.roles.filter { !$0.byOrganization }, desk: desk)
        case .invited(let invitation): InviteSheet(invitation: invitation)
        }
      }
    if let people = desk.people.value {
      SettingsCard {
        ForEach(people.people, id: \.id) { person in
          MemberRow(person: person, team: team, desk: desk, session: session)
        }
      }
    } else {
      FeedNotice(problem: desk.people.problem).frame(minHeight: 160)
    }
  }
}
