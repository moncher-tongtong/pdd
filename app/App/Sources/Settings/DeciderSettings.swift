import PDDApi
import SwiftUI

/// 참여자가 몇 명 모여야 하는지와, 역할에게 넘기는 결정을 정해요.
struct DeciderSettings: View {
  let team: Team
  let desk: TeamDesk
  @State private var isAdding = false
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let head = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .top, spacing: 32))
    SettingsCard { QuorumRow(count: team.ideaQuorum, desk: desk) }
    head {
      VStack(alignment: .leading, spacing: 4) {
        Text("역할에게 넘기는 결정").font(.headline)
        Text("PRD는 참여자가 모두 확정해요. 여기에 적은 일이 나오면 AI가 물음 하나로 뽑아 맡은 역할에게 넘겨요.")
          .foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      Button("결정 더하기", systemImage: "plus") { isAdding = true }
    }
    .padding(.top, 8)
    .sheet(isPresented: $isAdding) { NewPolicyForm(roles: team.roles, desk: desk) }
    if team.policies.isEmpty {
      Text("넘기는 결정이 없어요. 이야기하는 사람끼리 모두 정해요.").foregroundStyle(.secondary)
    }
    ForEach(team.policies, id: \.id) { policy in
      PolicyCard(policy: policy, roles: team.roles, desk: desk)
    }
  }
}
