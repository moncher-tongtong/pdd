import PDDApi
import SwiftUI

/// 팀을 보고 바꾸는 묶음이에요. 내가 바꿀 수 없으면 까닭을 알리고 모두 잠가요.
struct TeamSettings<Rows: View>: View {
  let workspace: Workspace
  @ContentBuilder let rows: (Team, TeamDesk) -> Rows
  @State private var desk: TeamDesk

  init(workspace: Workspace, @ContentBuilder rows: @escaping (Team, TeamDesk) -> Rows) {
    self.workspace = workspace
    self.rows = rows
    _desk = State(initialValue: TeamDesk(workspace))
  }

  var body: some View {
    if let team = workspace.team.value {
      if let locked = team.locked {
        Label(locked, systemImage: "lock").foregroundStyle(.secondary)
      }
      ForEach(team.short, id: \.self) { RefusalLabel(reason: $0) }
      rows(team, desk).disabled(team.locked != nil)
    } else {
      FeedNotice(problem: workspace.team.problem).frame(minHeight: 240)
    }
  }
}
