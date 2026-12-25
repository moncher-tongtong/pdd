import PDDApi
import SwiftUI

/// 일 하나에 대한 한쪽의 설정이에요. 에이전트와 모델, 깊이를 고르고 항상 알려 줄 글을 적어요.
struct AgentSection: View {
  let place: AgentDesk.Place
  let setup: AgentSetup
  let desk: AgentDesk

  private var setting: AgentSetting? {
    setup.setting(at: place)
  }

  private var model: Binding<String?> {
    Binding { setting?.choice?.model } set: { model in
      Task { await desk.choose(model: model, at: place) }
    }
  }

  private var effort: Binding<Components.Schemas.Effort?> {
    Binding { setting?.choice?.effort?.value1 } set: { effort in
      Task { await desk.choose(effort: effort, at: place) }
    }
  }

  var body: some View {
    let chosen = setting?.choice?.agent.value1
    VStack(alignment: .leading, spacing: 12) {
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 8) {
          Text(place.owner.title).font(.headline).accessibilityAddTraits(.isHeader)
          SavingMark(isSaving: desk.errands.isRunning(.choice(place)))
        }
        Text(place.owner.guide)
          .foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
      if place.owner == .project, let locked = setup.locked {
        Label(locked, systemImage: "lock").foregroundStyle(.secondary)
      }
      SettingsCard {
        if place.owner == .mine {
          SettingsRow(title: "프로젝트 설정 따르기") {
            pick("프로젝트 설정 따르기", isChosen: chosen == nil) {
              await desk.followProject(at: place)
            }
          }
        }
        ForEach(setup.agents, id: \.id) { agent in
          SettingsRow(title: agent.name, guide: agent.blocked ?? "") {
            pick(agent.name, isChosen: agent.id.value1 == chosen) {
              await desk.choose(agent.id.value1, at: place)
            }
            .disabled(agent.blocked != nil)
          }
        }
        if let models = setting?.options?.models, !models.isEmpty {
          SettingsRow(title: "모델") {
            Picker("모델", selection: model) {
              Text("기본값").tag(String?.none)
              ForEach(models, id: \.id) { Text($0.name).tag($0.id) }
            }
            .menuLine()
          }
        }
        if let efforts = setting?.options?.efforts, !efforts.isEmpty {
          SettingsRow(title: "생각하는 깊이", guide: "깊을수록 오래 걸리고 사용량을 많이 써요.") {
            Picker("생각하는 깊이", selection: effort) {
              Text("기본값").tag(Components.Schemas.Effort?.none)
              ForEach(efforts, id: \.self) { Text($0.label).tag($0) }
            }
            .menuLine()
          }
        }
        // 글을 적는 칸을 일마다 새로 만들어야, 실행 취소가 다른 일의 글을 고치지 않아요.
        AgentGuideRow(place: place, desk: desk).id(place)
      }
      RefusalLabel(reason: desk.errands.refusals[.choice(place)])
    }
    .accessibilityElement(children: .contain)
    .accessibilityLabel(place.owner.title)
  }

  @ContentBuilder
  private func pick(
    _ name: String,
    isChosen: Bool,
    _ choose: @escaping () async -> Void,
  ) -> some View {
    if isChosen {
      Label("사용 중", systemImage: "checkmark").foregroundStyle(Theme.accent)
    } else {
      Button("사용하기") { Task { await choose() } }.accessibilityLabel("\(name) 사용하기")
    }
  }
}
