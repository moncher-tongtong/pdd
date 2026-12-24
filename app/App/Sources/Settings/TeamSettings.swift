import PDDApi
import SwiftUI

/// 팀을 보고 바꾸는 묶음이에요. 내가 바꿀 수 없으면 까닭을 알리고 모두 잠가요.
struct TeamSettings<Rows: View>: View {
  let project: ProjectDesk
  @ContentBuilder let rows: (Team, TeamDesk) -> Rows
  @State private var desk: TeamDesk

  init(project: ProjectDesk, @ContentBuilder rows: @escaping (Team, TeamDesk) -> Rows) {
    self.project = project
    self.rows = rows
    _desk = State(initialValue: TeamDesk(project))
  }

  var body: some View {
    if let team = project.team.value {
      if let locked = team.locked {
        Label(locked, systemImage: "lock").foregroundStyle(.secondary)
      }
      ForEach(team.short, id: \.self) { RefusalLabel(reason: $0) }
      rows(team, desk).disabled(team.locked != nil)
    } else {
      FeedNotice(problem: project.team.problem).frame(minHeight: 240)
    }
  }
}
