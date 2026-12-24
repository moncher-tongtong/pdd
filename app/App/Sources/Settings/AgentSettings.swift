import PDDApi
import SwiftUI

/// 이 프로젝트의 일을 맡길 에이전트를 골라요.
struct AgentSettings: View {
  let workspace: Workspace
  @State private var feed: Feed<Components.Schemas.AgentDto>
  @State private var errand: Errand<Components.Schemas.AgentId> = .init()
  @Environment(\.appearsActive) private var appearsActive

  init(workspace: Workspace) {
    self.workspace = workspace
    let client = workspace.server.client
    _feed = State(initialValue: Feed([.team]) { try await client.getAgent().ok.body.json })
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let agent = feed.value {
        if let locked = agent.locked {
          Label(locked, systemImage: "lock").foregroundStyle(.secondary)
        }
        SettingsCard {
          ForEach(agent.agents, id: \.id) { candidate in
            SettingsRow(title: candidate.name, guide: candidate.blocked ?? "") {
              choice(of: candidate, isChosen: candidate.id.value1 == agent.chosen.value1)
            }
          }
        }
        .disabled(agent.locked != nil)
        Text("고르면 다음에 시작하는 일부터 맡아요. 하고 있던 일은 하던 에이전트가 마쳐요.")
          .font(.callout)
          .foregroundStyle(.secondary)
        RefusalLabel(reason: errand.refusal)
      } else {
        FeedNotice(problem: feed.problem).frame(minHeight: 160)
      }
    }
    .task { await feed.follow(workspace.live) }
    // 막힌 까닭을 보고 다른 곳에서 로그인한 뒤 돌아오면 바로 고를 수 있게 다시 물어요.
    .onChange(of: appearsActive) {
      if appearsActive {
        Task { await feed.refresh() }
      }
    }
  }

  @ContentBuilder
  private func choice(
    of candidate: Components.Schemas.AgentStatusDto,
    isChosen: Bool,
  ) -> some View {
    if isChosen {
      Label("맡고 있어요", systemImage: "checkmark").foregroundStyle(Theme.accent)
    } else {
      Button { Task { await choose(candidate.id.value1) } } label: {
        BusyLabel(title: "맡기기", isBusy: errand.running == candidate.id.value1)
      }
      .disabled(candidate.blocked != nil)
      .accessibilityLabel("\(candidate.name)에게 맡기기")
    }
  }

  private func choose(_ id: Components.Schemas.AgentId) async {
    await errand.run(id) {
      let form = Components.Schemas.AgentFormDto(agent: .init(value1: id))
      try await feed.replace(with: workspace.server.client.putAgent(body: .json(form)).ok.body.json)
    }
  }
}
