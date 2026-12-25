import PDDApi
import SwiftUI

/// AI가 하는 일마다 어느 에이전트에게 어떻게 맡길지 정해요. 프로젝트의 것을 각자 자기가 시킨 일에서만 바꿀 수 있어요.
struct AgentSettings: View {
  let project: ProjectDesk
  @Environment(\.appearsActive) private var appearsActive

  var body: some View {
    @Bindable var desk = project.agentDesk
    VStack(alignment: .leading, spacing: 28) {
      if let setup = desk.setup.value {
        VStack(alignment: .leading, spacing: 10) {
          Picker("작업", selection: $desk.job) {
            ForEach(setup.jobs, id: \.id) { Text($0.id.value1.title).tag($0.id.value1) }
          }
          .pickerStyle(.segmented)
          .labelsHidden()
          Text(desk.job.guide).foregroundStyle(.secondary)
          RefusalLabel(reason: setup.jobs.first { $0.id.value1 == desk.job }?.problem)
        }
        AgentSection(place: .init(job: desk.job, owner: .project), setup: setup, desk: desk)
          .disabled(setup.locked != nil)
        AgentSection(place: .init(job: desk.job, owner: .mine), setup: setup, desk: desk)
        Text("바꾸면 다음에 시작하는 작업부터 적용돼요. 진행 중인 작업은 하던 대로 마쳐요.")
          .font(.callout)
          .foregroundStyle(.secondary)
      } else {
        FeedNotice(problem: desk.setup.problem).frame(minHeight: 160)
      }
    }
    .onAppear { desk.errands.dismissRefusals() }
    .task { await desk.setup.follow(project.live) }
    // 막힌 까닭을 보고 다른 곳에서 로그인한 뒤 돌아오면 바로 고를 수 있게 다시 물어요.
    .onChange(of: appearsActive) {
      if appearsActive {
        Task { await desk.setup.refresh() }
      }
    }
  }
}
