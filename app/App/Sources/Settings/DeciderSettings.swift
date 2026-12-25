import PDDApi
import SwiftUI

/// 참여자가 몇 명 모여야 하는지와, 담당 역할이 정하는 결정을 정해요.
struct DeciderSettings: View {
  let team: Team
  let desk: TeamDesk
  @State private var isAdding = false

  var body: some View {
    let isLocked = team.locked != nil
    SettingsCard { QuorumRow(count: team.ideaQuorum, desk: desk) }.disabled(isLocked)
    SettingsHead(
      title: "담당 역할이 정하는 결정",
      guide: "PRD는 참여자가 모두 확정해야 구현을 시작해요. 여기에 적은 일이 생기면 AI가 따로 질문을 만들어 담당 역할에게 물어봐요.",
      verb: "결정 추가하기",
    ) { isAdding = true }
      // 시트까지 잠그면 적던 사람이 닫지도 못해서 시트보다 안쪽만 잠가요.
      .disabled(isLocked)
      .padding(.top, 8)
      .sheet(isPresented: $isAdding) { NewPolicyForm(roles: team.roles, desk: desk) }
    if team.policies.isEmpty {
      Text("담당 역할이 정하는 결정이 없어요. 대화하는 사람끼리 모두 정해요.").foregroundStyle(.secondary)
    }
    ForEach(team.policies, id: \.id) { policy in
      PolicyCard(policy: policy, roles: team.roles, desk: desk).disabled(isLocked)
    }
  }
}
